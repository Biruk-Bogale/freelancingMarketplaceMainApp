import { and, count, desc, eq } from "drizzle-orm";
import type { createLogger } from "@oneminutelogs/express";
import {
  accounts,
  client_metadata,
  freelancer_metadata,
  freelancer_portfolios,
  job_posts,
  proposals,
} from "../../database/schema.js";
import {
  FreelancerProfileData,
  PortfolioData,
  SaveFreelancerProfileInput,
} from "./@types.js";
import { db } from "../../database/client.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/api-error.js";
import { randomUUID } from "crypto";
import { imageKit } from "../../config/imageKit.js";
import {
  ACCOUNT_AUTH_CACHE_TTL_SECONDS,
  getAccountAuthCacheKey,
} from "../../config/constants.js";
import { redis } from "../../config/redis.js";
import { addConnects } from "../connects/connects.service.js";
import { createClerkClient } from "@clerk/backend";

const getClientCountry = async (clientId: string) => {
  if (!env.clerkSecretKey) {
    throw new ApiError(503, "Authentication is not configured.");
  }

  const client = await createClerkClient({
    secretKey: env.clerkSecretKey,
  }).users.getUser(clientId);
  const country = client.unsafeMetadata.country;

  return typeof country === "string" ? country : null;
};

export const getFreelancerProfile = async (
  userId: string,
): Promise<FreelancerProfileData | null> => {
  const [result] = await db
    .select()
    .from(freelancer_metadata)
    .innerJoin(
      accounts,
      and(
        eq(accounts.auth_id, freelancer_metadata.auth_id),
        eq(accounts.role, "FREELANCER"),
      ),
    )
    .where(eq(freelancer_metadata.auth_id, userId))
    .limit(1);

  if (!result) return null;

  const profile = result.freelancer_metadata;

  const portfolios = await db
    .select()
    .from(freelancer_portfolios)
    .where(eq(freelancer_portfolios.freelancer_id, profile.id));

  return {
    ...profile,
    identityVerified: result.accounts.identityVerified === true,
    joined_at: profile.created_at,
    portfolios,
  };
};

const uploadPortfolioImages = async (
  userId: string,
  portfolios: PortfolioData[],
  logger: ReturnType<typeof createLogger>,
) => {
  if (!env.imageKitPrivateKey) {
    throw new ApiError(503, "Portfolio image uploads are not configured.");
  }

  const uploadedFileIds: string[] = [];
  const uploadedPortfolios: PortfolioData[] = [];

  try {
    for (const portfolio of portfolios) {
      if (!portfolio.cover_image.url.startsWith("data:image/")) {
        uploadedPortfolios.push(portfolio);
        continue;
      }

      let upload;
      try {
        upload = await imageKit.files.upload({
          file: portfolio.cover_image.url,
          fileName: `portfolio-${randomUUID()}`,
          folder: `/onemarketplace/freelancer-portfolios/${userId}`,
        });
      } catch (error) {
        await logger.error({
          message: "Object store failed",
          eventName: "storage.failed",
          attributes: {
            "storage.bucket": "imagekit",
            "error.type": error instanceof Error ? error.name : "unknown",
            "user.id": userId,
          },
        });
        throw error;
      }

      if (!upload.fileId || !upload.url) {
        const error = new ApiError(502, "Portfolio image upload failed.");
        await logger.error({
          message: "Object store failed",
          eventName: "storage.failed",
          attributes: {
            "storage.bucket": "imagekit",
            "error.type": error.name,
            "user.id": userId,
          },
        });
        throw error;
      }

      uploadedFileIds.push(upload.fileId);
      await logger.info({
        message: "Upload completed",
        eventName: "upload.succeeded",
        attributes: {
          "file.id": upload.fileId,
          "file.content_type": portfolio.cover_image.url
            .slice("data:".length)
            .split(";")[0]!,
          "user.id": userId,
        },
      });

      uploadedPortfolios.push({
        ...portfolio,
        cover_image: { imageId: upload.fileId, url: upload.url },
      });
    }
    return { uploadedPortfolios, uploadedFileIds };
  } catch (error) {
    await Promise.allSettled(
      uploadedFileIds.map((fileId) => imageKit.files.delete(fileId)),
    );
    throw error;
  }
};

export const saveFreelancerProfile = async (
  input: SaveFreelancerProfileInput,
  isOnboarded: Boolean | undefined,
  logger: ReturnType<typeof createLogger>,
): Promise<FreelancerProfileData> => {
  const existingImages = await db
    .select({ cover_image: freelancer_portfolios.cover_image })
    .from(freelancer_portfolios)
    .innerJoin(
      freelancer_metadata,
      eq(freelancer_portfolios.freelancer_id, freelancer_metadata.id),
    )
    .where(eq(freelancer_metadata.auth_id, input.userId));

  const { uploadedPortfolios, uploadedFileIds } = await uploadPortfolioImages(
    input.userId,
    input.portfolios,
    logger,
  );

  let profile: FreelancerProfileData;

  try {
    profile = await db.transaction(async (transaction) => {
      const [account] = await transaction
        .update(accounts)
        .set({ isOnboardingComplete: true })
        .where(
          and(
            eq(accounts.auth_id, input.userId),
            eq(accounts.role, "FREELANCER"),
          ),
        )
        .returning();

      if (!account) throw new ApiError(404, "Freelancer account not found.");

      let country = input.country;
      let city = input.city;

      if (account.identityVerified) {
        const [existingMetadata] = await transaction
          .select({
            country: freelancer_metadata.country,
            city: freelancer_metadata.city,
          })
          .from(freelancer_metadata)
          .where(eq(freelancer_metadata.auth_id, input.userId));

        if (existingMetadata) {
          country = existingMetadata.country;
          city = existingMetadata.city;
        }
      }

      const metadataValues = {
        professional_title: input.professional_title,
        professional_description: input.professional_description,
        hourly_rate: input.hourly_rate,
        country,
        city,
        availability_status: input.availability_status,
        weekly_availability: input.weekly_availability,
        experience_level: input.experience_level,
        skills: input.skills,
        languages: input.languages,
      };

      const [metadata] = await transaction
        .insert(freelancer_metadata)
        .values({
          auth_id: input.userId,
          ...metadataValues,
        })
        .onConflictDoUpdate({
          target: freelancer_metadata.auth_id,
          set: metadataValues,
        })
        .returning();

      if (!metadata) {
        throw new ApiError(500, "Freelancer profile could not be saved.");
      }

      await transaction
        .delete(freelancer_portfolios)
        .where(eq(freelancer_portfolios.freelancer_id, metadata.id));

      const portfolios = await transaction
        .insert(freelancer_portfolios)
        .values(
          uploadedPortfolios.map((portfolio) => ({
            freelancer_id: metadata.id,
            ...portfolio,
          })),
        )
        .returning();

      return {
        professional_title: metadata.professional_title,
        professional_description: metadata.professional_description,
        hourly_rate: metadata.hourly_rate,
        country: metadata.country,
        city: metadata.city,
        availability_status: metadata.availability_status,
        weekly_availability: metadata.weekly_availability,
        experience_level: metadata.experience_level,
        skills: metadata.skills,
        languages: metadata.languages,
        portfolios,
        identityVerified: account.identityVerified === true,
        joined_at: metadata.created_at,
      };
    });
  } catch (error) {
    await Promise.allSettled(
      uploadedFileIds.map((fileId) => imageKit.files.delete(fileId)),
    );
    throw error;
  }
  const retainedImageIds = new Set(
    uploadedPortfolios.map(({ cover_image }) => cover_image.imageId),
  );

  await Promise.allSettled(
    existingImages
      .map(({ cover_image }) => cover_image.imageId)
      .filter((fileId) => fileId && !retainedImageIds.has(fileId))
      .map((fileId) => imageKit.files.delete(fileId)),
  );

  try {
    if (!isOnboarded) {
      await addConnects(input.userId);
    }
  } catch (error) {
    console.log(error, "onboarding freelancer connects adding error.");
  }

  await redis.setEx(
    getAccountAuthCacheKey(input.userId, "freelancer"),
    ACCOUNT_AUTH_CACHE_TTL_SECONDS,
    JSON.stringify({
      userId: input.userId,
      role: "freelancer",
      accountExists: true,
      isOnboarded: true,
    }),
  );

  return profile;
};

export interface JobFeedFilters {
  sort?: "best-match" | "recent";
  levels?: string[];
  durations?: string[];
  minBudget?: number;
  maxBudget?: number;
  minProposals?: number;
  maxProposals?: number;
  paymentVerified?: boolean;
}

// Strips spacing/punctuation so equivalent skill names entered through
// different UI conventions still match, e.g. "Next Js" (freelancer skill
// picker) vs "Next.js" (job post skill tag) — both normalize to "nextjs".
const normalizeSkill = (skill: string) =>
  skill.toLowerCase().replace(/[^a-z0-9]/g, "");

// Shared by both the freelancer and agency job feeds — "skills" is either a
// freelancer's own skills or an agency's tags, matched against each job's
// required skills and title/description text the same way either side.
export const getMatchedJobPostsBySkills = async (
  skillList: string[],
  filters: JobFeedFilters = {},
) => {
  const skills = skillList.map(normalizeSkill);

  const jobs = await db
    .select({
      job: job_posts,
      companyName: client_metadata.company_name,
      paymentVerified: accounts.paymentMethodVerified,
    })
    .from(job_posts)
    .innerJoin(accounts, eq(job_posts.client_id, accounts.auth_id))
    .innerJoin(
      client_metadata,
      eq(job_posts.client_id, client_metadata.auth_id),
    )
    .where(eq(job_posts.status, "PUBLISHED"))
    .orderBy(desc(job_posts.published_at));

  const proposalCounts = await db
    .select({ jobId: proposals.job_id, count: count(proposals.id) })
    .from(proposals)
    .groupBy(proposals.job_id);

  const clientCountries = new Map(
    await Promise.all(
      [...new Set(jobs.map(({ job }) => job.client_id))].map(
        async (clientId) =>
          [clientId, await getClientCountry(clientId)] as const,
      ),
    ),
  );

  const counts = new Map(
    proposalCounts?.map((item) => [item.jobId, Number(item.count)]),
  );

  const filteredJobs = jobs
    .map(({ job, companyName, paymentVerified }) => ({
      ...job,
      companyName,
      clientCountry: clientCountries.get(job.client_id) ?? null,
      paymentVerified: paymentVerified === true,
      proposalCount: counts?.get(job.id) ?? 0,
    }))
    .filter((job) => {
      const budget = Number(job.total_budget);
      return (
        (!filters.levels?.length ||
          filters.levels.includes(job.expertise_level)) &&
        (!filters.durations?.length ||
          filters.durations.includes(job.expected_duration)) &&
        (filters.minBudget === undefined || budget >= filters.minBudget) &&
        (filters.maxBudget === undefined || budget <= filters.maxBudget) &&
        (filters.minProposals === undefined ||
          job.proposalCount >= filters.minProposals) &&
        (filters.maxProposals === undefined ||
          job.proposalCount <= filters.maxProposals) &&
        (!filters.paymentVerified || job.paymentVerified)
      );
    });

  if (filters.sort === "recent") return filteredJobs;

  return filteredJobs
    .map((job) => {
      const jobSkills = job.skills.map(normalizeSkill);
      const content = normalizeSkill(`${job.title} ${job.description}`);
      const skillMatches = skills.filter((skill) =>
        jobSkills.some(
          (jobSkill) => jobSkill === skill || jobSkill.includes(skill),
        ),
      ).length;
      const contentMatches = skills.filter((skill) =>
        content.includes(skill),
      ).length;

      return { ...job, matchScore: skillMatches * 2 + contentMatches };
    })
    .filter((job) => job.matchScore > 0)
    .sort(
      (first, second) =>
        second.matchScore - first.matchScore ||
        new Date(second.published_at ?? second.created_at ?? 0).getTime() -
          new Date(first.published_at ?? first?.created_at ?? 0).getTime(),
    );
};

export const getMatchedJobPosts = async (
  userId: string,
  filters: JobFeedFilters = {},
) => {
  const [profile] = await db
    .select({ skills: freelancer_metadata.skills })
    .from(freelancer_metadata)
    .where(eq(freelancer_metadata.auth_id, userId));

  if (!profile) throw new ApiError(404, "Freelancer profile not found.");

  return getMatchedJobPostsBySkills(profile.skills, filters);
};

export const getFreelancerJobPost = async (jobId: string) => {
  const [result] = await db
    .select({
      job: job_posts,
      companyName: client_metadata.company_name,
      companyDescription: client_metadata.company_description,
      paymentVerified: accounts.paymentMethodVerified,
      clientJoinedAt: accounts.created_at,
    })
    .from(job_posts)
    .innerJoin(accounts, eq(job_posts.client_id, accounts.auth_id))
    .innerJoin(
      client_metadata,
      eq(job_posts.client_id, client_metadata.auth_id),
    )
    .where(and(eq(job_posts.id, jobId), eq(job_posts.status, "PUBLISHED")))
    .limit(1);

  if (!result) throw new ApiError(404, "Job post not found.");

  const [proposalTotal] = await db
    .select({ count: count(proposals.id) })
    .from(proposals)
    .where(eq(proposals.job_id, jobId));

  const clientCountry = await getClientCountry(result.job.client_id);

  return {
    ...result.job,
    companyName: result.companyName,
    companyDescription: result.companyDescription,
    clientCountry,
    paymentVerified: result.paymentVerified === true,
    clientJoinedAt: result.clientJoinedAt,
    proposalCount: Number(proposalTotal?.count ?? 0),
  };
};
