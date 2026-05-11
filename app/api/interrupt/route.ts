import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { getCompany } from "@/lib/companies";
import { getRoundInstructions, isRoundType, ROUND_LABELS, type InterviewQuestion, type RoundType } from "@/lib/interview-config";

export const runtime = "nodejs";

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";

type InterruptRequest = {
  company?: string;
  round?: string;
  rollingTranscript?: string;
  question?: Pick<InterviewQuestion, "id" | "title" | "prompt" | "rubric">;
  secondsSpeaking?: number;
  interruptsUsed?: number;
};

type InterruptDecision = {
  interrupt: boolean;
  follow_up_question: string | null;
  reason: string;
};

const noInterrupt: InterruptDecision = {
  interrupt: false,
  follow_up_question: null,
  reason: "No candidate answer content to evaluate yet."
};

export async function POST(request: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local." },
      { status: 500 }
    );
  }

  let body: InterruptRequest;

  try {
    body = (await request.json()) as InterruptRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const transcript = body.rollingTranscript?.trim();

  if (!transcript) {
    return NextResponse.json(noInterrupt);
  }

  if (!body.question?.rubric) {
    return NextResponse.json({ error: "Missing active question rubric." }, { status: 400 });
  }

  if ((body.interruptsUsed ?? 0) >= 3) {
    return NextResponse.json({
      interrupt: false,
      follow_up_question: null,
      reason: "Interrupt cap reached for this question."
    } satisfies InterruptDecision);
  }

  const company = getCompany(body.company ?? "stripe") ?? getCompany("stripe");
  const round: RoundType = body.round && isRoundType(body.round) ? body.round : "behavioral";

  try {
    const anthropic = new Anthropic({ apiKey });
    const message = await anthropic.messages.create({
      model: ANTHROPIC_MODEL,
      max_tokens: 300,
      temperature: 0,
      system:
        "You are a conservative interrupt detector for a realistic big tech software engineering interview. Decide whether the interviewer should briefly interrupt the candidate right now. Return only valid JSON with no markdown.",
      messages: [
        {
          role: "user",
          content: buildInterruptPrompt({
            transcript,
            companyName: company?.name ?? "Stripe",
            round,
            question: body.question,
            secondsSpeaking: body.secondsSpeaking ?? 0,
            interruptsUsed: body.interruptsUsed ?? 0
          })
        }
      ]
    });

    const text = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    const decision = parseDecision(text);

    return NextResponse.json(decision);
  } catch (error) {
    console.error("Interrupt detection failed", error);
    return NextResponse.json(
      { error: "Failed to evaluate interrupt decision." },
      { status: 500 }
    );
  }
}

function buildInterruptPrompt({
  transcript,
  companyName,
  round,
  question,
  secondsSpeaking,
  interruptsUsed
}: {
  transcript: string;
  companyName: string;
  round: RoundType;
  question: NonNullable<InterruptRequest["question"]>;
  secondsSpeaking: number;
  interruptsUsed: number;
}) {
  return `You are evaluating whether to interrupt a candidate mid-answer in a ${companyName} ${ROUND_LABELS[round]} interview.

Round-specific instructions:
${getRoundInstructions(round)}

Round-specific interrupt criteria:
${getRoundInterruptCriteria(round)}

Question:
${question.title}
${question.prompt}

Question rubric:
${JSON.stringify(question.rubric, null, 2)}

Candidate's current answer so far, focusing on the last ~30-60 seconds:
${transcript}

Candidate has been speaking for approximately ${Math.round(secondsSpeaking)} seconds in the current/recent turn.
Interrupts already used for this question: ${interruptsUsed} of 3.

Interrupt ONLY if at least one of these is clearly true:
- The candidate is hand-waving on a critical detail.
- The candidate said something factually wrong that would materially break the answer.
- The candidate is skipping a must-have rubric item and appears to be building the answer without it.
- The candidate has been talking for more than 60 seconds without addressing the core question.

Do NOT interrupt if the candidate is making reasonable progress, asking clarifying questions, naming the risk even without full detail yet, or missing only a minor nice-to-have.

If you interrupt, the follow-up question must be short, concrete, and in the voice of a ${companyName} interviewer.

Respond ONLY with JSON in this exact shape:
{ "interrupt": true|false, "follow_up_question": "..." | null, "reason": "..." }`;
}

function getRoundInterruptCriteria(round: RoundType) {
  switch (round) {
    case "behavioral":
      return "Interrupt if the candidate says only 'we' without clarifying their personal ownership, gives vague specifics, skips the situation/task/action/result structure, or gives impact with no measurable result.";
    case "dsa":
      return "Interrupt if the candidate hand-waves complexity, jumps to code without explaining approach, ignores constraints, skips edge cases, or cannot justify data structure choices.";
    case "system-design":
      return "Interrupt if the candidate jumps to architecture before requirements, over-engineers for the stated scale, skips APIs/data model, or hand-waves tradeoffs and bottlenecks.";
  }
}

function parseDecision(text: string): InterruptDecision {
  const jsonText = extractJsonObject(text);
  const parsed = JSON.parse(jsonText) as Partial<InterruptDecision>;

  const interrupt = parsed.interrupt === true;
  const followUp = typeof parsed.follow_up_question === "string" ? parsed.follow_up_question.trim() : null;
  const reason = typeof parsed.reason === "string" ? parsed.reason.trim() : "No reason provided.";

  return {
    interrupt: interrupt && Boolean(followUp),
    follow_up_question: interrupt && followUp ? followUp : null,
    reason
  };
}

function extractJsonObject(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Claude did not return a JSON object.");
  }

  return text.slice(start, end + 1);
}
