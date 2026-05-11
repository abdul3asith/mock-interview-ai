import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { Job, JobInput, JobStatus, JobStore } from "../types";
import { sqlite } from "./client";
import { deserialize, nowIso, serialize, toIsoString } from "./utils";

type JobRow = {
  id: string;
  type: string;
  payload: string;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  run_after: string;
  last_error: string | null;
  created_at: string;
};

export class SqliteJobStore implements JobStore {
  constructor(private readonly db: Database.Database) {}

  async enqueue(job: JobInput): Promise<string> {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO jobs (id, type, payload, status, attempts, max_attempts, run_after)
         VALUES (@id, @type, @payload, 'pending', 0, @maxAttempts, @runAfter)`
      )
      .run({
        id,
        type: job.type,
        payload: serialize(job.payload),
        maxAttempts: Math.max(1, Math.floor(job.maxAttempts ?? 5)),
        runAfter: toIsoString(job.runAfter) ?? nowIso()
      });

    return id;
  }

  async get(id: string): Promise<Job | null> {
    const row = this.db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as JobRow | undefined;
    return row ? mapJob(row) : null;
  }

  async update(
    id: string,
    patch: Partial<Pick<Job, "status" | "attempts" | "lastError" | "runAfter">>
  ): Promise<void> {
    const sets: string[] = [];
    const values: Record<string, unknown> = { id };

    if (patch.status !== undefined) {
      sets.push("status = @status");
      values.status = patch.status;
    }

    if (patch.attempts !== undefined) {
      sets.push("attempts = @attempts");
      values.attempts = patch.attempts;
    }

    if (patch.lastError !== undefined) {
      sets.push("last_error = @lastError");
      values.lastError = patch.lastError;
    }

    if (patch.runAfter !== undefined) {
      sets.push("run_after = @runAfter");
      values.runAfter = patch.runAfter;
    }

    if (sets.length === 0) return;
    this.db.prepare(`UPDATE jobs SET ${sets.join(", ")} WHERE id = @id`).run(values);
  }

  async list(opts: { status?: JobStatus; limit?: number } = {}): Promise<Job[]> {
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 500);
    const rows = opts.status
      ? (this.db.prepare("SELECT * FROM jobs WHERE status = ? ORDER BY created_at DESC LIMIT ?").all(opts.status, limit) as JobRow[])
      : (this.db.prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?").all(limit) as JobRow[]);

    return rows.map(mapJob);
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

export const sqliteJobStore = new SqliteJobStore(sqlite);
