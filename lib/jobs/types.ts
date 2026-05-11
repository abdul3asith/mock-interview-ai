import type { Job } from "@/lib/storage";

export type { Job };

export interface JobQueue {
  enqueue(type: string, payload: unknown, opts?: { runAfter?: Date }): Promise<string>;
  claim(workerId: string): Promise<Job | null>;
  complete(jobId: string): Promise<void>;
  fail(jobId: string, error: string): Promise<void>;
}
