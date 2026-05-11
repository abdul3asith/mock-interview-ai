import type Database from "better-sqlite3";
import type { Grade, GradeInput, GradeStore } from "../types";
import { sqlite } from "./client";
import { deserialize, nowIso, serialize, toIsoString } from "./utils";

type GradeRow = {
  session_id: string;
  verdict: string;
  scores: string;
  feedback: string;
  model_used: string | null;
  raw: string | null;
  created_at: string;
};

export class SqliteGradeStore implements GradeStore {
  constructor(private readonly db: Database.Database) {}

  async save(grade: GradeInput): Promise<Grade> {
    const createdAt = toIsoString(grade.createdAt) ?? nowIso();

    this.db
      .prepare(
        `INSERT INTO grades (session_id, verdict, scores, feedback, model_used, raw, created_at)
         VALUES (@sessionId, @verdict, @scores, @feedback, @modelUsed, @raw, @createdAt)
         ON CONFLICT(session_id) DO UPDATE SET
           verdict = excluded.verdict,
           scores = excluded.scores,
           feedback = excluded.feedback,
           model_used = excluded.model_used,
           raw = excluded.raw`
      )
      .run({
        sessionId: grade.sessionId,
        verdict: grade.verdict,
        scores: serialize(grade.scores),
        feedback: grade.feedback,
        modelUsed: grade.modelUsed ?? null,
        raw: serialize(grade.raw ?? null),
        createdAt
      });

    const saved = await this.get(grade.sessionId);
    if (!saved) throw new Error(`Failed to save grade for session ${grade.sessionId}`);
    return saved;
  }

  async get(sessionId: string): Promise<Grade | null> {
    const row = this.db.prepare("SELECT * FROM grades WHERE session_id = ?").get(sessionId) as GradeRow | undefined;
    if (!row) return null;

    return {
      sessionId: row.session_id,
      verdict: row.verdict,
      scores: deserialize(row.scores) ?? {},
      feedback: row.feedback,
      modelUsed: row.model_used,
      raw: deserialize(row.raw) ?? null,
      createdAt: row.created_at
    };
  }
}

export const sqliteGradeStore = new SqliteGradeStore(sqlite);
