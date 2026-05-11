export type SessionStatus = "in_progress" | "completed" | "abandoned";
export type TranscriptSpeaker = "interviewer" | "candidate" | "system";
export type JobStatus = "pending" | "running" | "done" | "failed";
export type ApiProvider = "openai" | "anthropic";

export type SessionInput = {
  id: string;
  company?: string | null;
  round?: string | null;
  questionId?: string | null;
  question?: unknown;
  transcript?: unknown;
  grade?: unknown;
  status?: SessionStatus;
  hintCount?: number;
  startedAt?: Date | string | null;
  endedAt?: Date | string | null;
  lastHeartbeatAt?: Date | string | null;
};

export type Session = {
  id: string;
  company: string | null;
  round: string | null;
  questionId: string | null;
  question: unknown | null;
  transcript: unknown | null;
  grade: unknown | null;
  status: SessionStatus;
  hintCount: number;
  startedAt: string | null;
  endedAt: string | null;
  lastHeartbeatAt: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export type SessionPatch = Partial<Omit<SessionInput, "id">>;

export interface SessionStore {
  create(session: SessionInput): Promise<Session>;
  get(id: string): Promise<Session | null>;
  update(id: string, patch: SessionPatch): Promise<void>;
  list(opts?: { status?: SessionStatus; limit?: number }): Promise<Session[]>;
}

export type TranscriptChunkInput = {
  sessionId: string;
  speaker: TranscriptSpeaker;
  text: string;
  timestampMs: number;
  id?: string;
  createdAt?: Date | string;
};

export type TranscriptChunk = Required<TranscriptChunkInput> & {
  createdAt: string;
};

export interface TranscriptStore {
  append(sessionId: string, chunk: Omit<TranscriptChunkInput, "sessionId">): Promise<TranscriptChunk>;
  list(sessionId: string): Promise<TranscriptChunk[]>;
}

export type GradeInput = {
  sessionId: string;
  verdict: string;
  scores: unknown;
  feedback: string;
  modelUsed?: string | null;
  raw?: unknown;
  createdAt?: Date | string;
};

export type Grade = Required<Omit<GradeInput, "modelUsed" | "createdAt">> & {
  modelUsed: string | null;
  createdAt: string;
};

export interface GradeStore {
  save(grade: GradeInput): Promise<Grade>;
  get(sessionId: string): Promise<Grade | null>;
}

export interface KvStore {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { ttlSeconds?: number; expiresAt?: Date | string | null }): Promise<void>;
  delete(key: string): Promise<void>;
}

export type JobInput = {
  type: string;
  payload: unknown;
  maxAttempts?: number;
  runAfter?: Date | string;
};

export type Job = {
  id: string;
  type: string;
  payload: unknown;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAfter: string;
  lastError: string | null;
  createdAt: string;
};

export interface JobStore {
  enqueue(job: JobInput): Promise<string>;
  get(id: string): Promise<Job | null>;
  update(id: string, patch: Partial<Pick<Job, "status" | "attempts" | "lastError" | "runAfter">>): Promise<void>;
  list(opts?: { status?: JobStatus; limit?: number }): Promise<Job[]>;
}

export type ApiUsageInput = {
  sessionId?: string | null;
  provider: ApiProvider;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  latencyMs?: number;
};

export interface ApiUsageStore {
  record(usage: ApiUsageInput): Promise<void>;
}
