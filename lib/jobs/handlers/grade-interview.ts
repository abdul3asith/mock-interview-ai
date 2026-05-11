import { getCompany } from "@/lib/companies";
import { ANTHROPIC_GRADE_MODEL, gradeInterview, type NormalizedGradeInput, type TranscriptItem } from "@/lib/grading";
import { isRoundType, type InterviewQuestion } from "@/lib/interview-config";
import { gradeStore, sessionStore, transcriptStore } from "@/lib/storage";

type GradeInterviewPayload = {
  session_id?: string;
  sessionId?: string;
};

export async function handleGradeInterview(payload: unknown) {
  const sessionId = getSessionId(payload);
  const existingGrade = await gradeStore.get(sessionId);

  if (existingGrade) {
    return;
  }

  const session = await sessionStore.get(sessionId);
  if (!session) {
    throw new Error(`Cannot grade missing session ${sessionId}`);
  }

  const question = normalizeQuestion(session.question);
  const transcript = await loadTranscript(sessionId, session.transcript);

  if (!question) {
    throw new Error(`Cannot grade session ${sessionId} without a question`);
  }

  if (transcript.length === 0) {
    throw new Error(`Cannot grade session ${sessionId} without transcript text`);
  }

  const roundCandidate = question.round ?? session.round ?? "";
  const round = isRoundType(roundCandidate) ? roundCandidate : "behavioral";
  const companySlug = String(question.company ?? session.company ?? "stripe");
  const company = getCompany(companySlug) ?? getCompany("stripe");

  const input: NormalizedGradeInput = {
    companySlug: company?.slug ?? "stripe",
    companyName: company?.name ?? "Stripe",
    round,
    question: {
      ...question,
      company: company?.slug ?? "stripe",
      round
    },
    transcript,
    hintCount: session.hintCount,
    codeText: typeof question.codeText === "string" ? question.codeText : undefined,
    designImageBase64: typeof question.designImageBase64 === "string" ? question.designImageBase64 : undefined
  };

  const grade = await gradeInterview(input);

  await gradeStore.save({
    sessionId,
    verdict: grade.verdict,
    scores: grade.scores,
    feedback: grade.specific_feedback,
    modelUsed: ANTHROPIC_GRADE_MODEL,
    raw: grade
  });

  await sessionStore.update(sessionId, {
    grade,
    status: "completed",
    endedAt: new Date()
  });
}

function getSessionId(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    throw new Error("grade-interview payload must be an object");
  }

  const value = (payload as GradeInterviewPayload).session_id ?? (payload as GradeInterviewPayload).sessionId;
  if (!value) {
    throw new Error("grade-interview payload is missing session_id");
  }

  return value;
}

function normalizeQuestion(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const question = value as Partial<InterviewQuestion> & {
    company?: string;
    round?: string;
    codeText?: string;
    designImageBase64?: string;
  };

  if (typeof question.id !== "string" || typeof question.title !== "string" || typeof question.prompt !== "string") {
    return null;
  }

  return question as InterviewQuestion & {
    company?: string;
    round?: string;
    codeText?: string;
    designImageBase64?: string;
  };
}

async function loadTranscript(sessionId: string, storedTranscript: unknown): Promise<TranscriptItem[]> {
  if (Array.isArray(storedTranscript)) {
    return storedTranscript.filter(isTranscriptItem);
  }

  const chunks = await transcriptStore.list(sessionId);
  return chunks
    .map((chunk) => ({
      id: chunk.id,
      role: chunk.speaker,
      text: chunk.text,
      final: true,
      timestamp: chunk.createdAt
    }))
    .filter(isTranscriptItem);
}

function isTranscriptItem(value: unknown): value is TranscriptItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<TranscriptItem>;
  return (
    (item.role === "candidate" || item.role === "interviewer" || item.role === "system") &&
    typeof item.text === "string" &&
    item.text.trim().length > 0
  );
}
