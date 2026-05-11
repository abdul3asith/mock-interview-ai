import { NextResponse } from "next/server";
import { gradeStore, jobStore, sessionStore } from "@/lib/storage";

export const runtime = "nodejs";

type GradeStatusProps = {
  params: Promise<{
    session_id: string;
  }>;
};

export async function GET(_request: Request, { params }: GradeStatusProps) {
  const { session_id: sessionId } = await params;
  const session = await sessionStore.get(sessionId);

  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const grade = await gradeStore.get(sessionId);

  if (grade?.raw) {
    return NextResponse.json({ session_id: sessionId, status: "done", grade: grade.raw });
  }

  const recentJobs = await jobStore.list({ limit: 100 });
  const job = recentJobs.find(
    (candidate) =>
      candidate.type === "grade-interview" &&
      typeof candidate.payload === "object" &&
      candidate.payload !== null &&
      ((candidate.payload as { session_id?: string; sessionId?: string }).session_id === sessionId ||
        (candidate.payload as { session_id?: string; sessionId?: string }).sessionId === sessionId)
  );

  if (job?.status === "failed") {
    return NextResponse.json({ session_id: sessionId, status: "failed", error: job.lastError ?? "Grading failed." });
  }

  return NextResponse.json({ session_id: sessionId, status: "grading" });
}
