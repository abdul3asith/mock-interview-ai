import { sqliteApiUsageStore } from "./sqlite/api-usage";
import { sqliteGradeStore } from "./sqlite/grades";
import { sqliteJobStore } from "./sqlite/jobs";
import { sqliteKvStore } from "./sqlite/kv";
import { sqliteSessionStore } from "./sqlite/sessions";
import { sqliteTranscriptStore } from "./sqlite/transcripts";

const driver = process.env.STORAGE_DRIVER ?? "sqlite";

if (driver !== "sqlite") {
  throw new Error(`Unsupported STORAGE_DRIVER "${driver}". Only "sqlite" is implemented locally.`);
}

export const sessionStore = sqliteSessionStore;
export const transcriptStore = sqliteTranscriptStore;
export const gradeStore = sqliteGradeStore;
export const kvStore = sqliteKvStore;
export const jobStore = sqliteJobStore;
export const apiUsageStore = sqliteApiUsageStore;

export const storage = {
  sessions: sessionStore,
  transcripts: transcriptStore,
  grades: gradeStore,
  kv: kvStore,
  jobs: jobStore,
  apiUsage: apiUsageStore
};

export type {
  ApiUsageInput,
  ApiUsageStore,
  Grade,
  GradeInput,
  GradeStore,
  Job,
  JobInput,
  JobStatus,
  JobStore,
  KvStore,
  Session,
  SessionInput,
  SessionPatch,
  SessionStatus,
  SessionStore,
  TranscriptChunk,
  TranscriptChunkInput,
  TranscriptSpeaker,
  TranscriptStore
} from "./types";
