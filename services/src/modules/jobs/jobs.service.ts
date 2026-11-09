import { db } from "../../database/client.js";
import { job_posts } from "../../database/schema.js";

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
