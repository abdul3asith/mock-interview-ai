import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { Job, JobQueue } from "./types";
import { sqlite } from "@/lib/storage/sqlite/client";
import { deserialize, nowIso, serialize, toIsoString } from "@/lib/storage/sqlite/utils";

type JobRow = {
  id: string;
  type: string;
  payload: string;
  status: Job["status"];
  attempts: number;
  max_attempts: number;
  run_after: string;
  last_error: string | null;
  created_at: string;
};

export class SqliteJobQueue implements JobQueue {
  constructor(private readonly db: Database.Database) {}

  async enqueue(type: string, payload: unknown, opts: { runAfter?: Date } = {}): Promise<string> {
    const id = randomUUID();

    this.db
      .prepare(
        `INSERT INTO jobs (id, type, payload, status, attempts, max_attempts, run_after)
         VALUES (@id, @type, @payload, 'pending', 0, 5, @runAfter)`
      )
      .run({
        id,
        type,
        payload: serialize(payload),
        runAfter: toIsoString(opts.runAfter) ?? nowIso()
      });

    return id;
  }

  async claim(_workerId: string): Promise<Job | null> {
    this.db.exec("BEGIN IMMEDIATE");

    try {
      const row = this.db
        .prepare(
          `SELECT * FROM jobs
           WHERE status = 'pending' AND datetime(run_after) <= datetime('now')
           ORDER BY created_at ASC
           LIMIT 1`
        )
        .get() as JobRow | undefined;

      if (!row) {
        this.db.exec("COMMIT");
        return null;
      }

      this.db
        .prepare("UPDATE jobs SET status = 'running', attempts = attempts + 1, last_error = NULL WHERE id = ?")
        .run(row.id);

      const claimed = this.db.prepare("SELECT * FROM jobs WHERE id = ?").get(row.id) as JobRow;
      this.db.exec("COMMIT");
      return mapJob(claimed);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  async complete(jobId: string): Promise<void> {
    this.db.prepare("UPDATE jobs SET status = 'done', last_error = NULL WHERE id = ?").run(jobId);
  }

  async fail(jobId: string, error: string): Promise<void> {
    const row = this.db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId) as JobRow | undefined;
    if (!row) return;

    const terminalFailure = row.attempts >= row.max_attempts;
    const delaySeconds = Math.min(300, 2 ** Math.max(row.attempts, 1));
    const nextRun = new Date(Date.now() + delaySeconds * 1000).toISOString();

    this.db
      .prepare(
        `UPDATE jobs
         SET status = @status,
             run_after = @runAfter,
             last_error = @lastError
         WHERE id = @id`
      )
      .run({
        id: jobId,
        status: terminalFailure ? "failed" : "pending",
        runAfter: terminalFailure ? row.run_after : nextRun,
        lastError: error.slice(0, 2000)
      });
  }
}

function mapJob(row: JobRow): Job {
  return {
    id: row.id,
    type: row.type,
    payload: deserialize(row.payload),
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    runAfter: row.run_after,
    lastError: row.last_error,
    createdAt: row.created_at
  };
}

export const jobQueue = new SqliteJobQueue(sqlite);
