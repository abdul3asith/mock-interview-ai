import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { normalizeGradeRequest, type GradeRequestPayload, type InterviewGrade } from "@/lib/grading";
import { jobQueue } from "@/lib/jobs";
import { sessionStore } from "@/lib/storage";

export const runtime = "nodejs";
export type { InterviewGrade };

export async function POST(request: Request) {
  let body: GradeRequestPayload;

  try {
    body = (await request.json()) as GradeRequestPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  let normalized: ReturnType<typeof normalizeGradeRequest>;

  try {
    normalized = normalizeGradeRequest(body);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid grading request." }, { status: 400 });
  }

  try {
    const sessionId = randomUUID();

    await sessionStore.create({
      id: sessionId,
      company: normalized.companySlug,
      round: normalized.round,
      questionId: normalized.question.id,
      question: normalized.question,
      transcript: normalized.transcript,
      status: "completed",
      hintCount: normalized.hintCount,
      endedAt: new Date()
    });

    const jobId = await jobQueue.enqueue("grade-interview", { session_id: sessionId });

    return NextResponse.json({ session_id: sessionId, id: sessionId, job_id: jobId, status: "grading" });
  } catch (error) {
    console.error("Failed to enqueue interview grading", error);
    return NextResponse.json({ error: "Failed to enqueue interview grading." }, { status: 500 });
  }
}
