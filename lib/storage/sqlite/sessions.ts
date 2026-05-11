import type Database from "better-sqlite3";
import type { Session, SessionInput, SessionPatch, SessionStatus, SessionStore } from "../types";
import { sqlite } from "./client";
import { deserialize, nowIso, serialize, toIsoString } from "./utils";

type SessionRow = {
  id: string;
  company: string | null;
  round: string | null;
  question_id: string | null;
  question: string | null;
  transcript: string | null;
  grade: string | null;
  status: SessionStatus;
  hint_count: number;
  started_at: string | null;
  ended_at: string | null;
  last_heartbeat_at: string | null;
  created_at: string;
  updated_at: string | null;
};

export class SqliteSessionStore implements SessionStore {
  constructor(private readonly db: Database.Database) {}

  async create(session: SessionInput): Promise<Session> {
    const status = session.status ?? (session.grade ? "completed" : "in_progress");
    const now = nowIso();

    this.db
      .prepare(
        `INSERT INTO sessions (
          id, company, round, question_id, question, transcript, grade, status, hint_count,
          started_at, ended_at, last_heartbeat_at, updated_at
        ) VALUES (
          @id, @company, @round, @questionId, @question, @transcript, @grade, @status, @hintCount,
          @startedAt, @endedAt, @lastHeartbeatAt, @updatedAt
        )
        ON CONFLICT(id) DO UPDATE SET
          company = excluded.company,
          round = excluded.round,
          question_id = excluded.question_id,
          question = excluded.question,
          transcript = excluded.transcript,
          grade = excluded.grade,
          status = excluded.status,
          hint_count = excluded.hint_count,
          started_at = COALESCE(sessions.started_at, excluded.started_at),
          ended_at = excluded.ended_at,
          last_heartbeat_at = excluded.last_heartbeat_at,
          updated_at = excluded.updated_at`
      )
      .run({
        id: session.id,
        company: session.company ?? null,
        round: session.round ?? null,
        questionId: session.questionId ?? null,
        question: serialize(session.question ?? null),
        transcript: serialize(session.transcript ?? []),
        grade: session.grade === undefined ? null : serialize(session.grade),
        status,
        hintCount: Math.max(0, Math.floor(session.hintCount ?? 0)),
        startedAt: toIsoString(session.startedAt) ?? now,
        endedAt: toIsoString(session.endedAt) ?? (status === "completed" ? now : null),
        lastHeartbeatAt: toIsoString(session.lastHeartbeatAt) ?? now,
        updatedAt: now
      });

    const created = await this.get(session.id);
    if (!created) throw new Error(`Failed to create session ${session.id}`);
    return created;
  }

  async get(id: string): Promise<Session | null> {
    const row = this.db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as SessionRow | undefined;
    return row ? mapSession(row) : null;
  }

  async update(id: string, patch: SessionPatch): Promise<void> {
    const sets: string[] = [];
    const values: Record<string, unknown> = { id, updatedAt: nowIso() };

    addField(sets, values, "company", "company", patch.company ?? undefined);
    addField(sets, values, "round", "round", patch.round ?? undefined);
    addField(sets, values, "question_id", "questionId", patch.questionId ?? undefined);

    if (patch.question !== undefined) {
      sets.push("question = @question");
      values.question = serialize(patch.question);
    }

    if (patch.transcript !== undefined) {
      sets.push("transcript = @transcript");
      values.transcript = serialize(patch.transcript);
    }

    if (patch.grade !== undefined) {
      sets.push("grade = @grade");
      values.grade = serialize(patch.grade);
    }

    if (patch.status !== undefined) {
      sets.push("status = @status");
      values.status = patch.status;
    }

    if (patch.hintCount !== undefined) {
      sets.push("hint_count = @hintCount");
      values.hintCount = Math.max(0, Math.floor(patch.hintCount));
    }

    addDateField(sets, values, "started_at", "startedAt", patch.startedAt);
    addDateField(sets, values, "ended_at", "endedAt", patch.endedAt);
    addDateField(sets, values, "last_heartbeat_at", "lastHeartbeatAt", patch.lastHeartbeatAt);

    if (sets.length === 0) return;

    sets.push("updated_at = @updatedAt");
    this.db.prepare(`UPDATE sessions SET ${sets.join(", ")} WHERE id = @id`).run(values);
  }

  async list(opts: { status?: SessionStatus; limit?: number } = {}): Promise<Session[]> {
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 500);
    const rows = opts.status
      ? (this.db
          .prepare("SELECT * FROM sessions WHERE status = ? ORDER BY created_at DESC LIMIT ?")
          .all(opts.status, limit) as SessionRow[])
      : (this.db.prepare("SELECT * FROM sessions ORDER BY created_at DESC LIMIT ?").all(limit) as SessionRow[]);

    return rows.map(mapSession);
  }
}

function addField(
  sets: string[],
  values: Record<string, unknown>,
  column: string,
  param: string,
  value: string | null | undefined
) {
  if (value === undefined) return;
  sets.push(`${column} = @${param}`);
  values[param] = value;
}

function addDateField(
  sets: string[],
  values: Record<string, unknown>,
  column: string,
  param: string,
  value: Date | string | null | undefined
) {
  if (value === undefined) return;
  sets.push(`${column} = @${param}`);
  values[param] = toIsoString(value);
}

function mapSession(row: SessionRow): Session {
  return {
    id: row.id,
    company: row.company,
    round: row.round,
    questionId: row.question_id,
    question: deserialize(row.question),
    transcript: deserialize(row.transcript),
    grade: deserialize(row.grade),
    status: row.status,
    hintCount: row.hint_count,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    lastHeartbeatAt: row.last_heartbeat_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export const sqliteSessionStore = new SqliteSessionStore(sqlite);
