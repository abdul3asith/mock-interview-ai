"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatedScoreBar } from "@/components/AnimatedScoreBar";
import { GradientMesh } from "@/components/GradientMesh";
import { Reveal } from "@/components/Reveal";
import type { InterviewGrade } from "@/lib/grading";
import type { StripeQuestion } from "@/lib/interview-config";

type TranscriptItem = {
  role: "candidate" | "interviewer" | "system";
  text: string;
  timestamp?: string;
};

type GradePollResponse =
  | { status: "done"; grade: InterviewGrade }
  | { status: "grading" }
  | { status: "failed"; error?: string };

type ReportClientProps = {
  id: string;
  initialGrade: InterviewGrade | null;
  question: StripeQuestion | null;
  transcript: TranscriptItem[];
  hintCount: number;
};

const verdictStyles: Record<InterviewGrade["verdict"], { label: string; badge: string; panel: string }> = {
  strong_hire: {
    label: "Strong Hire",
    badge: "bg-success text-white",
    panel: "border-emerald-200 bg-white/75"
  },
  hire: {
    label: "Hire",
    badge: "bg-success text-white",
    panel: "border-emerald-200 bg-white/75"
  },
  no_hire: {
    label: "No Hire",
    badge: "bg-warning text-white",
    panel: "border-amber-200 bg-white/75"
  },
  strong_no_hire: {
    label: "Strong No Hire",
    badge: "bg-danger text-white",
    panel: "border-red-200 bg-white/75"
  }
};

export function ReportClient({ id, initialGrade, question, transcript, hintCount }: ReportClientProps) {
  const [grade, setGrade] = useState(initialGrade);
  const [status, setStatus] = useState<"grading" | "done" | "failed">(initialGrade ? "done" : "grading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (grade) return;

    let cancelled = false;

    async function poll() {
      try {
        const response = await fetch(`/api/grade/${id}`, { cache: "no-store" });
        const data = (await response.json()) as GradePollResponse | { error?: string };

        if (cancelled) return;

        if (!response.ok) {
          setStatus("failed");
          setError("error" in data ? data.error ?? "Failed to load grading status." : "Failed to load grading status.");
          return;
        }

        if (!("status" in data)) {
          setStatus("failed");
          setError(data.error ?? "Failed to load grading status.");
          return;
        }

        if (data.status === "done") {
          setGrade(data.grade);
          setStatus("done");
          return;
        }

        if (data.status === "failed") {
          setStatus("failed");
          setError(data.error ?? "The grading job failed.");
          return;
        }

        setStatus("grading");
      } catch {
        if (!cancelled) {
          setStatus("failed");
          setError("Could not reach the grading status endpoint.");
        }
      }
    }

    void poll();
    const intervalId = window.setInterval(poll, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [grade, id]);

  if (!grade) {
    return <PendingReport status={status} error={error} question={question} id={id} />;
  }

  const verdict = verdictStyles[grade.verdict] ?? verdictStyles.no_hire;

  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-10 text-ink">
      <GradientMesh />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Reveal>
          <section className={`glass-card rounded-[2rem] border p-8 ${verdict.panel}`}>
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-ink-muted">Interview report</p>
                <h1 className="accent-text mt-3 text-5xl font-bold tracking-[-0.04em] sm:text-7xl">{verdict.label}</h1>
                <p className="mt-4 max-w-2xl text-base font-medium leading-7 text-ink-muted">
                  {grade.would_real_stripe_pass_you
                    ? "Claude judged this as likely passing a real Stripe-style screen."
                    : "Claude judged this as unlikely to pass a real Stripe-style screen."}
                </p>
              </div>
              <div className="rounded-3xl border border-white/70 bg-white/80 p-5 text-center shadow-card backdrop-blur-xl">
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-ink-muted">Overall</p>
                <p className="mt-2 text-6xl font-bold tracking-[-0.05em]">{grade.score_overall}</p>
                <p className="text-sm text-ink-muted">/ 10</p>
              </div>
            </div>
          </section>
        </Reveal>

        {question ? (
          <Reveal delay={0.05}>
            <section className="glass-card rounded-[2rem] p-6">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-ink-muted">Question</p>
              <h2 className="mt-2 text-2xl font-bold">{question.title}</h2>
              <p className="mt-4 text-sm leading-7 text-ink-muted">{question.prompt}</p>
            </section>
          </Reveal>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <Reveal delay={0.08}>
            <div className="glass-card rounded-[2rem] p-6">
              <h2 className="text-xl font-bold">Score Breakdown</h2>
              <div className="mt-6 space-y-5">
                {Object.entries(grade.scores).map(([label, value]) => (
                  <AnimatedScoreBar key={label} label={formatScoreLabel(label)} value={value} />
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.12}>
            <div className="glass-card rounded-[2rem] p-6">
              <h2 className="text-xl font-bold">Signal</h2>
              <div className="mt-5 flex flex-wrap gap-3">
                <span className={`rounded-full px-4 py-2 text-sm font-bold ${verdict.badge}`}>{verdict.label}</span>
                <span className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-ink-muted shadow-card">
                  Real Stripe pass: {grade.would_real_stripe_pass_you ? "Yes" : "No"}
                </span>
                {hintCount > 0 ? (
                  <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-900 shadow-card">
                    Hints used: {hintCount}
                  </span>
                ) : null}
              </div>
              <p className="mt-5 text-sm leading-7 text-ink-muted">
                The score is intentionally calibrated harshly. A passing result should show production-safe reasoning, not just a plausible happy-path answer.
              </p>
            </div>
          </Reveal>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <FeedbackList title="Strengths" items={grade.strengths} empty="No meaningful strengths were identified." />
          <FeedbackList title="Weaknesses" items={grade.weaknesses} empty="No specific weaknesses were identified." />
        </section>

        <Reveal delay={0.16}>
          <section className="glass-card rounded-[2rem] p-6">
            <h2 className="text-xl font-bold">Specific Feedback</h2>
            <div className="mt-4 whitespace-pre-wrap text-sm leading-7 text-ink-muted">{grade.specific_feedback}</div>
          </section>
        </Reveal>

        <Reveal delay={0.2}>
          <section className="glass-card rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold">Transcript</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Saved from the voice interview session. This report URL is unique and can be shared directly.
                </p>
              </div>
              <Link
                href="/interview?autostart=1"
                className="focus-ring rounded-full bg-accent-gradient px-5 py-3 text-center text-sm font-bold text-white shadow-glow transition hover:scale-[1.02]"
              >
                Practice again
              </Link>
            </div>
            <div className="mt-6 space-y-4">
              {transcript.map((item, index) => (
                <article key={`${item.role}-${index}`} className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-card">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{item.role}</p>
                  <p className="mt-2 whitespace-pre-wrap font-mono text-sm leading-7 text-ink-muted">{item.text}</p>
                </article>
              ))}
            </div>
          </section>
        </Reveal>
      </div>
    </main>
  );
}

function PendingReport({ status, error, question, id }: { status: string; error: string | null; question: StripeQuestion | null; id: string }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-10 text-ink">
      <GradientMesh />
      <section className="glass-card w-full max-w-3xl rounded-[2rem] p-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-ink-muted">Interview report</p>
        <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] sm:text-6xl">
          {status === "failed" ? "Grading failed" : "Grading your interview..."}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted">
          {status === "failed"
            ? error ?? "The background worker could not finish the grade."
            : "The API accepted your transcript instantly. Keep the local worker running and this page will update automatically."}
        </p>
        {question ? (
          <div className="mt-6 rounded-2xl border border-white/70 bg-white/70 p-4 shadow-card">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Question</p>
            <h2 className="mt-2 text-xl font-bold">{question.title}</h2>
          </div>
        ) : null}
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-4 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-indigo-300 via-violet-300 to-pink-300" />
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className="rounded-full border border-slate-200 px-5 py-3 text-center text-sm font-bold text-ink transition hover:bg-white">
            Back home
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-accent-gradient px-5 py-3 text-sm font-bold text-white shadow-glow transition hover:scale-[1.02]"
          >
            Check now
          </button>
        </div>
        <p className="mt-5 font-mono text-xs text-ink-muted">Session: {id}</p>
      </section>
    </main>
  );
}

function formatScoreLabel(label: string) {
  return label
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function FeedbackList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <Reveal delay={0.14}>
      <section className="glass-card rounded-[2rem] p-6">
        <h2 className="text-xl font-bold">{title}</h2>
        {items.length > 0 ? (
          <ul className="mt-4 space-y-3 text-sm leading-7 text-ink-muted">
            {items.map((item) => (
              <li key={item} className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-card">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-ink-muted">{empty}</p>
        )}
      </section>
    </Reveal>
  );
}
