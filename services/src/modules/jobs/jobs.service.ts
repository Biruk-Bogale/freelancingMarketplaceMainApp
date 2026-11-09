import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "../../database/client.js";
import { job_posts } from "../../database/schema.js";
import { ApiError } from "../../utils/api-error.js";

type JobData = Omit<typeof job_posts.$inferInsert, "client_id">;

export const createJobPost = async (userId: string, data: JobData) => {
  try {
    const [job] = await db
      .insert(job_posts)
      .values({
        ...data,
        client_id: userId,
      })
      .returning();
    return job;
  } catch (error) {
    throw error;
  }
};

export const getJobPosts = async (userId: string, jobId?: string) => {
  return db
    .select()
    .from(job_posts)
    .where(
      jobId
        ? and(eq(job_posts.client_id, userId), eq(job_posts.id, jobId))
        : eq(job_posts.client_id, userId),
    )
    .orderBy(desc(job_posts.created_at));
};

export const updateJobPost = async (
  userId: string,
  jobId: string,
  data: Partial<typeof job_posts.$inferInsert>,
) => {
  const [existingJob] = await db
    .select()
    .from(job_posts)
    .where(
      and(
        eq(job_posts.id, jobId),
        eq(job_posts.client_id, userId),
        ne(job_posts.status, "HIRED"),
      ),
    )
    .limit(1);

  if (!existingJob) throw new ApiError(404, "Editable job post not found.");

  let job;

  try {
    [job] = await db
      .update(job_posts)
      .set({ ...data, updated_at: new Date() })
      .where(
        and(
          eq(job_posts.id, jobId),
          eq(job_posts.client_id, userId),
          ne(job_posts.status, "HIRED"),
        ),
      )
      .returning();
  } catch (error) {
    throw error;
  }
};

export const deleteJobPost = async (userId: string, jobId: string) => {
  const [job] = await db
    .delete(job_posts)
    .where(
      and(
        eq(job_posts.id, jobId),
        eq(job_posts.client_id, userId),
        ne(job_posts.status, "HIRED"),
      ),
    )
    .returning();

  if (!job) throw new ApiError(404, "Deleteable job post not found.");

  return job;
};
