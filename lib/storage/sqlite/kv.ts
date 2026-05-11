import type Database from "better-sqlite3";
import type { KvStore } from "../types";
import { sqlite } from "./client";
import { deserialize, serialize, toIsoString } from "./utils";

type KvRow = {
  value: string;
  expires_at: string | null;
};

export class SqliteKvStore implements KvStore {
  constructor(private readonly db: Database.Database) {}

  async get<T = unknown>(key: string): Promise<T | null> {
    const row = this.db.prepare("SELECT value, expires_at FROM kv WHERE key = ?").get(key) as KvRow | undefined;
    if (!row) return null;

    if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
      await this.delete(key);
      return null;
    }

    return deserialize<T>(row.value);
  }

  async set(key: string, value: unknown, opts: { ttlSeconds?: number; expiresAt?: Date | string | null } = {}): Promise<void> {
    const expiresAt = opts.ttlSeconds
      ? new Date(Date.now() + opts.ttlSeconds * 1000).toISOString()
      : toIsoString(opts.expiresAt ?? null);

    this.db
      .prepare(
        `INSERT INTO kv (key, value, expires_at)
         VALUES (@key, @value, @expiresAt)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at`
      )
      .run({ key, value: serialize(value), expiresAt });
  }

  async delete(key: string): Promise<void> {
    this.db.prepare("DELETE FROM kv WHERE key = ?").run(key);
  }
}

export const sqliteKvStore = new SqliteKvStore(sqlite);
