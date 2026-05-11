import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { TranscriptChunk, TranscriptStore } from "../types";
import { sqlite } from "./client";
import { nowIso, toIsoString } from "./utils";

type TranscriptRow = {
  id: string;
  session_id: string;
  speaker: TranscriptChunk["speaker"];
  text: string;
  timestamp_ms: number;
  created_at: string;
};

export class SqliteTranscriptStore implements TranscriptStore {
  constructor(private readonly db: Database.Database) {}

  async append(
    sessionId: string,
    chunk: Omit<TranscriptChunk, "sessionId" | "createdAt"> & { createdAt?: Date | string }
  ): Promise<TranscriptChunk> {
    const id = chunk.id ?? randomUUID();
    const createdAt = toIsoString(chunk.createdAt) ?? nowIso();

    this.db
      .prepare(
        `INSERT INTO transcript_chunks (id, session_id, speaker, text, timestamp_ms, created_at)
         VALUES (@id, @sessionId, @speaker, @text, @timestampMs, @createdAt)`
      )
      .run({
        id,
        sessionId,
        speaker: chunk.speaker,
        text: chunk.text,
        timestampMs: Math.max(0, Math.floor(chunk.timestampMs)),
        createdAt
      });

    return { id, sessionId, speaker: chunk.speaker, text: chunk.text, timestampMs: chunk.timestampMs, createdAt };
  }

  async list(sessionId: string): Promise<TranscriptChunk[]> {
    const rows = this.db
      .prepare("SELECT * FROM transcript_chunks WHERE session_id = ? ORDER BY timestamp_ms ASC, created_at ASC")
      .all(sessionId) as TranscriptRow[];

    return rows.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      speaker: row.speaker,
      text: row.text,
      timestampMs: row.timestamp_ms,
      createdAt: row.created_at
    }));
  }
}

export const sqliteTranscriptStore = new SqliteTranscriptStore(sqlite);
