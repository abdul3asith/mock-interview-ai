import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { ApiUsageInput, ApiUsageStore } from "../types";
import { sqlite } from "./client";

export class SqliteApiUsageStore implements ApiUsageStore {
  constructor(private readonly db: Database.Database) {}

  async record(usage: ApiUsageInput): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO api_usage (
          id, session_id, provider, model, input_tokens, output_tokens, cost_usd, latency_ms
        ) VALUES (
          @id, @sessionId, @provider, @model, @inputTokens, @outputTokens, @costUsd, @latencyMs
        )`
      )
      .run({
        id: randomUUID(),
        sessionId: usage.sessionId ?? null,
        provider: usage.provider,
        model: usage.model,
        inputTokens: Math.max(0, Math.floor(usage.inputTokens ?? 0)),
        outputTokens: Math.max(0, Math.floor(usage.outputTokens ?? 0)),
        costUsd: usage.costUsd ?? 0,
        latencyMs: Math.max(0, Math.floor(usage.latencyMs ?? 0))
      });
  }
}

export const sqliteApiUsageStore = new SqliteApiUsageStore(sqlite);
