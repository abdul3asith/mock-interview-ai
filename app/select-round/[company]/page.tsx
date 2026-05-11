import Link from "next/link";
import { notFound } from "next/navigation";
import { FloatingLogo } from "@/components/FloatingLogo";
import { GradientMesh } from "@/components/GradientMesh";
import { SelectionCard } from "@/components/SelectionCard";
import { getCompany } from "@/lib/companies";

export const metadata = {
  title: "Select Round - Big Tech Interview Simulator",
  description: "Choose the round type you want to practice."
};

type SelectRoundPageProps = {
  params: Promise<{
    company: string;
  }>;
};

const rounds = [
  {
    slug: "behavioral",
    title: "Behavioral",
    description: "STAR stories, ownership, values, measurable impact, and company-specific signal.",
    accentColor: "#6366F1"
  },
  {
    slug: "dsa",
    title: "DSA",
    description: "Clarify constraints, explain approach, write code, analyze time and space complexity.",
    accentColor: "#8B5CF6"
  },
  {
    slug: "system-design",
    title: "System Design",
    description: "Entry-level design practice: requirements, APIs, data model, tradeoffs, and scale awareness.",
    accentColor: "#EC4899"
  }
];

export default async function SelectRoundPage({ params }: SelectRoundPageProps) {
  const { company: companySlug } = await params;
  const company = getCompany(companySlug);

  if (!company) {
    notFound();
  }

  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-10 text-ink sm:px-10">
      <GradientMesh />
      <section className="mx-auto w-full max-w-6xl">
        <Link href="/select-company" className="text-sm font-semibold text-ink-muted underline-offset-4 transition hover:text-ink hover:underline">
          Back to companies
        </Link>

        <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-4">
              <FloatingLogo index={0}>
                <company.logoComponent className="shadow-glow" />
              </FloatingLogo>
              <p className="text-sm font-bold uppercase tracking-[0.28em] text-ink-muted">{company.name}</p>
            </div>
            <h1 className="mt-5 max-w-4xl text-5xl font-bold tracking-[-0.05em] sm:text-7xl">
              What round are you preparing for at {company.name}?
            </h1>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-8 text-ink-muted">
              Choose the shape of the interview. The next step will adapt the voice interviewer, layout, prompts, and grading dimensions.
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {rounds.map((round, index) => (
            <SelectionCard
              key={round.slug}
              href={`/interview/${company.slug}/${round.slug}`}
              title={round.title}
              description={round.description}
              accentColor={round.accentColor}
              index={index}
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-black text-white shadow-glow"
                style={{ background: `linear-gradient(135deg, ${round.accentColor}, ${company.brandColor})` }}
              >
                {index + 1}
              </div>
            </SelectionCard>
          ))}
        </div>
      </section>
    </main>
  );
}
