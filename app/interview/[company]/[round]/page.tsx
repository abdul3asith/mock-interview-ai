import { notFound } from "next/navigation";
import { InterviewShell } from "@/components/InterviewClient";
import { getCompany } from "@/lib/companies";
import { isRoundType } from "@/lib/interview-config";

type InterviewPageProps = {
  params: Promise<{
    company: string;
    round: string;
  }>;
};

export default async function InterviewPage({ params }: InterviewPageProps) {
  const { company, round } = await params;

  if (!getCompany(company) || !isRoundType(round)) {
    notFound();
  }

  return <InterviewShell company={company} round={round} />;
}
