import { jobQueue as sqliteJobQueue } from "./sqlite-queue";

const driver = process.env.JOB_QUEUE_DRIVER ?? "sqlite";

if (driver !== "sqlite") {
  throw new Error(`Unsupported JOB_QUEUE_DRIVER "${driver}". Only "sqlite" is implemented locally.`);
}

export const jobQueue = sqliteJobQueue;
export type { Job, JobQueue } from "./types";
