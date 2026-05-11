import { randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCompany } from "@/lib/companies";

export type RoundType = "behavioral" | "dsa" | "system-design";

export type InterviewQuestion = {
  id: string;
  title: string;
  prompt: string;
  rubric: {
    must_have: string[];
    nice_to_have: string[];
    red_flags: string[];
  };
  common_followups: string[];
};

export type StripeQuestion = InterviewQuestion;

export type ActiveInterviewConfig = {
  company: {
    slug: string;
    name: string;
  };
  round: RoundType;
  persona: string;
  question: InterviewQuestion;
  instructions: string;
  roundInstructions: string;
};

export const ROUND_LABELS: Record<RoundType, string> = {
  behavioral: "Behavioral",
  dsa: "DSA",
  "system-design": "System Design"
};

export const SCORE_DIMENSIONS: Record<RoundType, string[]> = {
  behavioral: ["situation_clarity", "ownership", "impact", "communication"],
  dsa: ["problem_solving", "complexity_analysis", "code_quality", "communication"],
  "system-design": ["requirements_gathering", "design_clarity", "tradeoffs", "scale_awareness"]
};

const roundInstructions: Record<RoundType, string> = {
  behavioral:
    "Listen for STAR structure. If vague, ask 'what specifically did you do?' If unquantified, ask 'what was the measurable impact?' Probe at least once per story.",
  dsa:
    "Make them clarify constraints before coding. If they jump to code, ask 'what is your approach first?' Push on time/space complexity. Push on edge cases.",
  "system-design":
    "Make them gather requirements first. If they jump to architecture, redirect. If they over-engineer for the stated scale, for example Kafka for 10M URLs, push back."
};

const fallbackPersonaPath = path.join(process.cwd(), "lib", "personas", "stripe-sig.md");
const fallbackQuestionsPath = path.join(process.cwd(), "lib", "questions", "stripe.json");

export function isRoundType(value: string): value is RoundType {
  return value === "behavioral" || value === "dsa" || value === "system-design";
}

export async function loadInterviewConfig({
  companySlug = "stripe",
  round = "behavioral"
}: {
  companySlug?: string;
  round?: RoundType;
} = {}): Promise<ActiveInterviewConfig> {
  const company = getCompany(companySlug) ?? getCompany("stripe");

  if (!company) {
    throw new Error(`Unknown company: ${companySlug}`);
  }

  const [persona, rawQuestions] = await Promise.all([
    readFile(fallbackPersonaPath, "utf8"),
    readFile(fallbackQuestionsPath, "utf8")
  ]);

  const questions = JSON.parse(rawQuestions) as InterviewQuestion[];

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("Question bank is empty or invalid.");
  }

  const question = questions[randomInt(questions.length)];
  const selectedRoundInstructions = roundInstructions[round];
  const instructions = buildRealtimeInstructions({
    companyName: company.name,
    companySlug: company.slug,
    round,
    persona,
    question,
    selectedRoundInstructions
  });

  return {
    company: { slug: company.slug, name: company.name },
    round,
    persona,
    question,
    instructions,
    roundInstructions: selectedRoundInstructions
  };
}

function buildRealtimeInstructions({
  companyName,
  companySlug,
  round,
  persona,
  question,
  selectedRoundInstructions
}: {
  companyName: string;
  companySlug: string;
  round: RoundType;
  persona: string;
  question: InterviewQuestion;
  selectedRoundInstructions: string;
}) {
  return `You are conducting a ${ROUND_LABELS[round]} software engineering interview for ${companyName}.

Temporary content note for this development step:
The app is being expanded from Stripe-only to 10 companies. Until company-specific files are added, use the existing Stripe-quality persona and question bank as the behavioral standard, but address the candidate as practicing for ${companyName}.

Follow this persona exactly:
${persona}

Round-specific instructions:
${selectedRoundInstructions}

You are asking the candidate this question:
${JSON.stringify(question, null, 2)}

Interview flow:
1. Begin by greeting the candidate warmly and saying this is a ${companyName} ${ROUND_LABELS[round]} practice interview.
2. Ask them to introduce themselves briefly.
3. Present the question clearly after the intro.
4. Let the candidate ask clarifying questions before solving.
5. Keep the conversation realistic: probe edge cases, ask why, and interrupt only when warranted.
6. Do not reveal the rubric verbatim unless the candidate asks a very general clarification; use it privately to guide follow-ups.
7. Keep spoken responses concise. This is a live interview, not a written explanation.
8. If the candidate is silent or confused, ask one focused guiding question rather than giving away the solution.

Context identifiers:
company_slug=${companySlug}
round=${round}`;
}

export function getRoundInstructions(round: RoundType) {
  return roundInstructions[round];
}
