import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportClient } from "@/components/report/ReportClient";
import { gradeStore, sessionStore } from "@/lib/storage";
import type { InterviewGrade } from "@/lib/grading";
import type { StripeQuestion } from "@/lib/interview-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{
    id: string;
  }>;
};

type TranscriptItem = {
  role: "candidate" | "interviewer" | "system";
  text: string;
  timestamp?: string;
};

const verdictLabels: Record<InterviewGrade["verdict"], string> = {
  strong_hire: "Strong Hire",
  hire: "Hire",
  no_hire: "No Hire",
  strong_no_hire: "Strong No Hire"
};

export async function generateMetadata({ params }: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const record = await sessionStore.get(id);

  if (!record) {
    return {
      title: "Interview report not found"
    };
  }

  const persistedGrade = await gradeStore.get(id);
  const grade = (persistedGrade?.raw ?? record.grade) as InterviewGrade | null;
  const question = record.question as StripeQuestion | null;

  if (!grade) {
    return {
      title: "Grading interview report",
      description: question ? `AI grading is in progress for ${question.title}.` : "AI grading is in progress."
    };
  }

  const label = verdictLabels[grade.verdict] ?? "No Hire";
  const title = `${label} (${grade.score_overall}/10) - Interview Report`;
  const description = question
    ? `AI-graded practice report for ${question.title}.`
    : "AI-graded big tech practice interview report.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [
        {
          url: `/report/${id}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: title
        }
      ]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/report/${id}/opengraph-image`]
    }
  };
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const record = await sessionStore.get(id);

  if (!record) {
    notFound();
  }

  const persistedGrade = await gradeStore.get(id);
  const grade = (persistedGrade?.raw ?? record.grade) as InterviewGrade | null;
  const question = record.question as StripeQuestion | null;
  const transcript = Array.isArray(record.transcript) ? (record.transcript as TranscriptItem[]) : [];

  return <ReportClient id={id} initialGrade={grade} question={question} transcript={transcript} hintCount={record.hintCount} />;
}
