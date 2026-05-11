import Anthropic from "@anthropic-ai/sdk";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCompany } from "@/lib/companies";
import {
  getRoundInstructions,
  isRoundType,
  ROUND_LABELS,
  SCORE_DIMENSIONS,
  type InterviewQuestion,
  type RoundType
} from "@/lib/interview-config";

export const ANTHROPIC_GRADE_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";

export type TranscriptItem = {
  id?: string;
  role: "candidate" | "interviewer" | "system";
  text: string;
  final?: boolean;
  timestamp?: string;
};

export type GradeRequestPayload = {
  company?: string;
  round?: string;
  question?: InterviewQuestion | null;
  transcript?: TranscriptItem[];
  hintCount?: number;
  codeText?: string;
  designImageBase64?: string;
};

export type InterviewGrade = {
  verdict: "strong_hire" | "hire" | "no_hire" | "strong_no_hire";
  score_overall: number;
  scores: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  specific_feedback: string;
  would_real_stripe_pass_you: boolean;
};

export type NormalizedGradeInput = {
  companySlug: string;
  companyName: string;
  round: RoundType;
  question: InterviewQuestion & {
    company?: string;
    round?: RoundType;
    codeText?: string;
    designImageBase64?: string;
  };
  transcript: TranscriptItem[];
  hintCount: number;
  codeText?: string;
  designImageBase64?: string;
};

export function normalizeGradeRequest(body: GradeRequestPayload): NormalizedGradeInput {
  if (!body.question) {
    throw new Error("Missing active interview question.");
  }

  if (!Array.isArray(body.transcript) || body.transcript.length === 0) {
    throw new Error("Missing interview transcript.");
  }

  const transcript = body.transcript.filter((item) => item.text?.trim());

  if (transcript.length === 0) {
    throw new Error("Transcript contains no usable text.");
  }

  const company = getCompany(body.company ?? "stripe") ?? getCompany("stripe");
  const round: RoundType = body.round && isRoundType(body.round) ? body.round : "behavioral";

  return {
    companySlug: company?.slug ?? "stripe",
    companyName: company?.name ?? "Stripe",
    round,
    question: {
      ...body.question,
      company: company?.slug ?? "stripe",
      round,
      codeText: body.codeText,
      designImageBase64: body.designImageBase64
    },
    transcript,
    hintCount: Math.max(0, Math.floor(body.hintCount ?? 0)),
    codeText: body.codeText,
    designImageBase64: body.designImageBase64
  };
}

export async function gradeInterview(input: NormalizedGradeInput): Promise<InterviewGrade> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured. Add it to .env.local.");
  }

  const persona = await readFile(path.join(process.cwd(), "lib", "personas", "stripe-sig.md"), "utf8");
  const anthropic = new Anthropic({ apiKey });

  const message = await anthropic.messages.create({
    model: ANTHROPIC_GRADE_MODEL,
    max_tokens: 1800,
    temperature: 0,
    system:
      "You are a senior big tech engineering interviewer grading a software engineering interview. Be direct, strict, and evidence-based. Return only valid JSON with no markdown.",
    messages: [
      {
        role: "user",
        content: buildGradePrompt({
          companyName: input.companyName,
          round: input.round,
          question: input.question,
          transcript: input.transcript,
          persona,
          codeText: input.codeText ?? input.question.codeText,
          designImageBase64: input.designImageBase64 ?? input.question.designImageBase64
        })
      }
    ]
  });

  const text = message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();

  return applyHintPenalty(normalizeGrade(parseJsonObject(text), input.round), input.hintCount);
}

function buildGradePrompt({
  companyName,
  round,
  question,
  transcript,
  persona,
  codeText,
  designImageBase64
}: {
  companyName: string;
  round: RoundType;
  question: InterviewQuestion;
  transcript: TranscriptItem[];
  persona: string;
  codeText?: string;
  designImageBase64?: string;
}) {
  const scoreDimensions = SCORE_DIMENSIONS[round];

  return `You are a senior ${companyName} interviewer grading this ${ROUND_LABELS[round]} interview.
Use the rubric strictly. Be honest: most candidates do not pass rigorous big tech interviews.
Do not inflate scores for pleasant communication if the answer is shallow or unsafe.

Temporary content note:
This app is being expanded beyond Stripe. Until company-specific content exists, the Stripe-quality persona/question bank is being used as the grading standard while targeting ${companyName}.

Round-specific instructions:
${getRoundInstructions(round)}

Question:
${JSON.stringify(question, null, 2)}

Persona expectations:
${persona}

Full transcript:
${formatTranscript(transcript)}

Code text, if this is a DSA round:
${codeText?.trim() || "No code text submitted."}

System design image, if this is a system design round:
${designImageBase64 ? "A design image was submitted. Image grading will be wired in Step D." : "No design image submitted."}

Hints requested by candidate: ${questionHintLine(transcript)}

Grade according to the question rubric, round type, and ${companyName} expectations.
If the candidate did not get far enough to demonstrate a category, score that category low rather than guessing.
If the candidate requested hints, account for that dependency in the feedback. A deterministic numeric penalty is applied after your JSON, so do not do additional arithmetic for the hint penalty.
Reference specific candidate statements or omissions in the feedback.

Output JSON exactly in this shape:
{
  "verdict": "strong_hire" | "hire" | "no_hire" | "strong_no_hire",
  "score_overall": 1-10,
  "scores": {
    ${scoreDimensions.map((dimension) => `"${dimension}": 1-10`).join(",\n    ")}
  },
  "strengths": ["..."],
  "weaknesses": ["..."],
  "specific_feedback": "2-3 paragraphs of actionable feedback referencing specific moments in the transcript",
  "would_real_stripe_pass_you": true|false
}`;
}

function formatTranscript(transcript: TranscriptItem[]) {
  return transcript
    .map((item) => {
      const role = item.role === "candidate" ? "Candidate" : item.role === "interviewer" ? "Interviewer" : "System";
      return `[${role}] ${item.text.trim()}`;
    })
    .join("\n\n");
}

function questionHintLine(transcript: TranscriptItem[]) {
  const hints = transcript.filter((item) => item.role === "system" && item.text.startsWith("Hint requested:"));
  return `${hints.length}${hints.length > 0 ? ` (${hints.map((item) => item.text).join(" | ")})` : ""}`;
}

function parseJsonObject(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Claude did not return a JSON object.");
  }

  return JSON.parse(text.slice(start, end + 1)) as Partial<InterviewGrade>;
}

function normalizeGrade(raw: Partial<InterviewGrade>, round: RoundType): InterviewGrade {
  const verdicts = new Set(["strong_hire", "hire", "no_hire", "strong_no_hire"]);
  const verdict = verdicts.has(raw.verdict ?? "") ? raw.verdict : "no_hire";
  const rawScores = raw.scores ?? {};
  const scores = Object.fromEntries(
    SCORE_DIMENSIONS[round].map((dimension) => [dimension, clampScore(rawScores[dimension])])
  );

  return {
    verdict: verdict as InterviewGrade["verdict"],
    score_overall: clampScore(raw.score_overall),
    scores,
    strengths: normalizeStringArray(raw.strengths),
    weaknesses: normalizeStringArray(raw.weaknesses),
    specific_feedback:
      typeof raw.specific_feedback === "string" && raw.specific_feedback.trim()
        ? raw.specific_feedback.trim()
        : "The grading model did not provide detailed feedback.",
    would_real_stripe_pass_you: raw.would_real_stripe_pass_you === true
  };
}

function applyHintPenalty(grade: InterviewGrade, hintCount: number): InterviewGrade {
  if (hintCount <= 0) return grade;

  const penalty = Math.min(3, hintCount);
  const penalizedOverall = Math.max(1, grade.score_overall - penalty);
  const penalizedFeedback = `${grade.specific_feedback}\n\nHint penalty: The candidate requested ${hintCount} hint${hintCount === 1 ? "" : "s"}, so the final overall score was reduced by ${penalty} point${penalty === 1 ? "" : "s"}.`;

  return {
    ...grade,
    verdict: adjustVerdictForScore(grade.verdict, penalizedOverall),
    score_overall: penalizedOverall,
    specific_feedback: penalizedFeedback,
    would_real_stripe_pass_you: penalizedOverall >= 7 && grade.would_real_stripe_pass_you
  };
}

function adjustVerdictForScore(verdict: InterviewGrade["verdict"], score: number): InterviewGrade["verdict"] {
  if (score <= 3) return "strong_no_hire";
  if (score <= 6) return "no_hire";
  if (score <= 8 && verdict === "strong_hire") return "hire";
  return verdict;
}

function clampScore(score: unknown) {
  const value = typeof score === "number" && Number.isFinite(score) ? score : 1;
  return Math.min(10, Math.max(1, Math.round(value)));
}

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}
