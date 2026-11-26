import { and, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "../../database/client.js";
import {
  client_metadata,
  connects,
  connects_history,
  job_posts,
  proposals,
} from "../../database/schema.js";
import { ApiError } from "../../utils/api-error.js";
import {
  CONNECTS_CACHE_TTL_SECONDS,
  getConnectsCacheKey,
  PROPOSAL_CONNECTS,
} from "../../config/constants.js";
import { redis } from "../../config/redis.js";
import { sendNotification } from "../../events/publisher.js";

export const submitProposal = async (
  freelancerId: string,
  input: {
    jobId: string;
    coverLetter: string;
    bidAmount: number;
    duration: string;
    screeningAnswers: string[];
  },
) => {
  const result = await db.transaction(async (transaction) => {
    const [job] = await transaction
      .select({
        id: job_posts.id,
        title: job_posts.title,
        clientId: job_posts.client_id,
        screeningQuestions: job_posts.screening_questions,
      })
      .from(job_posts)
      .where(
        and(eq(job_posts.id, input.jobId), eq(job_posts.status, "PUBLISHED")),
      )
      .limit(1);

    if (!job) throw new ApiError(404, "Job post not found.");

    const questions = job.screeningQuestions ?? [];

    if (
      input.screeningAnswers.length !== questions.length ||
      input.screeningAnswers.some((answer) => !answer)
    ) {
      throw new ApiError(400, "Answer every screening question.");
    }

    const [balance] = await transaction
      .update(connects)
      .set({
        connects: sql`${connects.connects} - ${PROPOSAL_CONNECTS}`,
        updated_at: new Date(),
      })
      .where(
        and(
          eq(connects.freelancer_id, freelancerId),
          gte(connects.connects, PROPOSAL_CONNECTS),
        ),
      )
      .returning();

    if (!balance) throw new ApiError(400, "Not enough Connects.");

    const [proposal] = await transaction
      .insert(proposals)
      .values({
        job_id: input.jobId,
        sender_id: freelancerId,
        sender_type: "FREELANCER",
        cover_letter: input.coverLetter,
        bid_amount: input.bidAmount.toString(),
        duration: input.duration,
        screening_answers: questions.map((question, index) => ({
          question,
          answer: input.screeningAnswers[index]!,
        })),
      })
      .onConflictDoNothing()
      .returning();

    if (!proposal)
      throw new ApiError(409, "You already submitted a proposal for this job.");

    await transaction.insert(connects_history).values({
      connects_id: balance.id,
      type: "Proposal submitted",
      description: job.title,
      amount: -PROPOSAL_CONNECTS,
    });

    return {
      proposal,
      connects: balance.connects,
      clientId: job.clientId,
      jobTitle: job.title,
    };
  });

  await redis.setEx(
    getConnectsCacheKey(freelancerId),
    CONNECTS_CACHE_TTL_SECONDS,
    String(result.connects),
  );

  await sendNotification({
    recipientId: result.clientId,
    type: "PROPOSAL_RECEIVED",
    title: "New proposal received",
    message: `A freelancer applied to “${result.jobTitle}”.`,
    link: `/proposals/${input.jobId}`,
    metadata: { proposalId: result.proposal.id, jobId: input.jobId },
  });

  return result;
};

const ACTIVE_PROPOSAL_STATUSES = new Set([
  "SUBMITTED",
  "VIEWED",
  "INTERVIEWED",
  "HIRED",
]);

export const getFreelancerProposalMetadata = async (freelancerId: string) => {
  const freelancerProposals = await db
    .select({
      jobId: proposals.job_id,
      status: proposals.status,
      submittedAt: proposals.created_at,
    })
    .from(proposals)
    .where(
      and(
        eq(proposals.sender_id, freelancerId),
        eq(proposals.sender_type, "FREELANCER"),
      ),
    )
    .orderBy(desc(proposals.created_at));

  const normalizedProposals = freelancerProposals.map((proposal) => ({
    ...proposal,
    status: proposal.status.toUpperCase(),
  }));

  return {
    proposals: normalizedProposals,
    counts: {
      total: normalizedProposals.length,
      active: normalizedProposals.filter((proposal) =>
        ACTIVE_PROPOSAL_STATUSES.has(proposal.status),
      ).length,
      viewed: normalizedProposals.filter(
        (proposal) => proposal.status === "VIEWED",
      ).length,
      interviewed: normalizedProposals.filter(
        (proposal) => proposal.status === "INTERVIEWED",
      ).length,
    },
  };
};

export const getFreelancerProposals = async (freelancerId: string) =>
  db
    .select({
      id: proposals.id,
      jobId: proposals.job_id,
      title: job_posts.title,
      company: client_metadata.company_name,
      status: proposals.status,
      submittedAt: proposals.created_at,
      budget: job_posts.total_budget,
      bidAmount: proposals.bid_amount,
      duration: proposals.duration,
      coverLetter: proposals.cover_letter,
      skills: job_posts.skills,
    })
    .from(proposals)
    .innerJoin(job_posts, eq(proposals.job_id, job_posts.id))
    .leftJoin(client_metadata, eq(job_posts.client_id, client_metadata.auth_id))
    .where(
      and(
        eq(proposals.sender_id, freelancerId),
        eq(proposals.sender_type, "FREELANCER"),
      ),
    )
    .orderBy(desc(proposals.created_at));
