import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { sessionStore } from "@/lib/storage";

export const runtime = "nodejs";

type DraftRequest = {
  id?: string;
  question?: unknown;
  transcript?: unknown;
  hintCount?: number;
};

export async function POST(request: Request) {
  let body: DraftRequest;

  try {
    body = (await request.json()) as DraftRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!Array.isArray(body.transcript)) {
    return NextResponse.json({ error: "Missing transcript array." }, { status: 400 });
  }

  const id = body.id || randomUUID();

  try {
    await sessionStore.create({
      id,
      question: body.question ?? null,
      transcript: body.transcript,
      status: "in_progress",
      hintCount: body.hintCount ?? 0
    });

    return NextResponse.json({ id });
  } catch (error) {
    console.error("Draft transcript save failed", error);
    return NextResponse.json({ error: "Failed to save transcript draft." }, { status: 500 });
  }
}
