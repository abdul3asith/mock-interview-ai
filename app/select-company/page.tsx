import { COMPANIES } from "@/lib/companies";
import { FloatingLogo } from "@/components/FloatingLogo";
import { GradientMesh } from "@/components/GradientMesh";
import { SelectionCard } from "@/components/SelectionCard";

export const metadata = {
  title: "Select Company - Big Tech Interview Simulator",
  description: "Choose the company you want to practice for."
};

export default function SelectCompanyPage() {
  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-10 text-ink sm:px-10">
      <GradientMesh />
      <section className="mx-auto w-full max-w-7xl">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.28em] text-ink-muted">Company target</p>
            <h1 className="mt-4 max-w-4xl text-5xl font-bold tracking-[-0.05em] sm:text-7xl">Where do you want to work?</h1>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-8 text-ink-muted">
              Pick your target. The interviewer, prompts, and grading rubric will adapt to that company’s bar.
            </p>
          </div>
          <div className="hidden max-w-xl grid-cols-5 gap-3 lg:grid">
            {COMPANIES.map((company, index) => (
              <FloatingLogo key={company.slug} index={index}>
                <company.logoComponent className="shadow-glow" />
              </FloatingLogo>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {COMPANIES.map((company, index) => (
            <SelectionCard
              key={company.slug}
              href={`/select-round/${company.slug}`}
              title={company.name}
              description={company.blurb}
              accentColor={company.brandColor}
              index={index}
            >
              <company.logoComponent className="shadow-card" />
            </SelectionCard>
          ))}
        </div>
      </section>
    </main>
  );
}
