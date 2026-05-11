import type Database from "better-sqlite3";

export function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      company TEXT,
      round TEXT,
      question_id TEXT,
      question TEXT,
      transcript TEXT,
      grade TEXT,
      status TEXT NOT NULL DEFAULT 'in_progress',
      hint_count INTEGER NOT NULL DEFAULT 0,
      started_at TEXT,
      ended_at TEXT,
      last_heartbeat_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transcript_chunks (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      speaker TEXT NOT NULL,
      text TEXT NOT NULL,
      timestamp_ms INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transcript_chunks_session_created
      ON transcript_chunks(session_id, created_at);

    CREATE TABLE IF NOT EXISTS grades (
      session_id TEXT PRIMARY KEY,
      verdict TEXT NOT NULL,
      scores TEXT NOT NULL,
      feedback TEXT NOT NULL,
      model_used TEXT,
      raw TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      run_after TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_claim
      ON jobs(status, run_after, created_at);

    CREATE TABLE IF NOT EXISTS api_usage (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_api_usage_provider_created
      ON api_usage(provider, created_at);

    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      expires_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_kv_expires_at ON kv(expires_at);
  `);

  ensureSessionColumn(db, "company", "TEXT");
  ensureSessionColumn(db, "round", "TEXT");
  ensureSessionColumn(db, "question_id", "TEXT");
  ensureSessionColumn(db, "question", "TEXT");
  ensureSessionColumn(db, "transcript", "TEXT");
  ensureSessionColumn(db, "grade", "TEXT");
  ensureSessionColumn(db, "status", "TEXT NOT NULL DEFAULT 'in_progress'");
  ensureSessionColumn(db, "hint_count", "INTEGER NOT NULL DEFAULT 0");
  ensureSessionColumn(db, "started_at", "TEXT");
  ensureSessionColumn(db, "ended_at", "TEXT");
  ensureSessionColumn(db, "last_heartbeat_at", "TEXT");
  ensureSessionColumn(db, "updated_at", "TEXT");

  db.exec(`
    UPDATE sessions SET status = 'completed' WHERE status = 'graded';
    UPDATE sessions SET status = 'in_progress' WHERE status = 'draft';
    UPDATE sessions SET started_at = COALESCE(started_at, created_at, CURRENT_TIMESTAMP);
    UPDATE sessions SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP);
    UPDATE sessions SET ended_at = COALESCE(ended_at, updated_at, CURRENT_TIMESTAMP) WHERE grade IS NOT NULL AND ended_at IS NULL;
  `);
}

function ensureSessionColumn(db: Database.Database, name: string, definition: string) {
  const columns = db.prepare("PRAGMA table_info(sessions)").all() as Array<{ name: string }>;
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has(name)) {
    db.exec(`ALTER TABLE sessions ADD COLUMN ${name} ${definition}`);
  }
}
