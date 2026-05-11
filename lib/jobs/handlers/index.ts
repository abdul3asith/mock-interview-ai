import type { Job } from "@/lib/jobs/types";
import { handleGenerateOgImage } from "./generate-og-image";
import { handleGradeInterview } from "./grade-interview";

type JobHandler = (payload: unknown) => Promise<void>;

const handlers: Record<string, JobHandler> = {
  "grade-interview": handleGradeInterview,
  "generate-og-image": handleGenerateOgImage
};

export async function runJobHandler(job: Job) {
  const handler = handlers[job.type];

  if (!handler) {
    throw new Error(`No handler registered for job type "${job.type}"`);
  }

  await handler(job.payload);
}
