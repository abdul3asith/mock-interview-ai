import type { ComponentType } from "react";

export type CompanySlug =
  | "google"
  | "meta"
  | "amazon"
  | "apple"
  | "microsoft"
  | "netflix"
  | "stripe"
  | "airbnb"
  | "uber"
  | "linkedin";

export type Company = {
  slug: CompanySlug;
  name: string;
  brandColor: string;
  blurb: string;
  logoComponent: ComponentType<{ className?: string }>;
};

function LetterLogo({ className = "", letters }: { className?: string; letters: string }) {
  return (
    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-black text-white shadow-card ${className}`}>
      {letters}
    </div>
  );
}

function GoogleLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#4285F4] ${className ?? ""}`} letters="G" />;
}

function MetaLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#0866FF] ${className ?? ""}`} letters="M" />;
}

function AmazonLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#FF9900] ${className ?? ""}`} letters="A" />;
}

function AppleLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#111827] ${className ?? ""}`} letters="" />;
}

function MicrosoftLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#7FBA00] ${className ?? ""}`} letters="MS" />;
}

function NetflixLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#E50914] ${className ?? ""}`} letters="N" />;
}

function StripeLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#635BFF] ${className ?? ""}`} letters="S" />;
}

function AirbnbLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#FF385C] ${className ?? ""}`} letters="AB" />;
}

function UberLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#000000] ${className ?? ""}`} letters="U" />;
}

function LinkedInLogo({ className }: { className?: string }) {
  return <LetterLogo className={`bg-[#0A66C2] ${className ?? ""}`} letters="in" />;
}

export const COMPANIES: Company[] = [
  {
    slug: "google",
    name: "Google",
    brandColor: "#4285F4",
    blurb: "Structured problem-solving, clarity, and Googleyness under ambiguity.",
    logoComponent: GoogleLogo
  },
  {
    slug: "meta",
    name: "Meta",
    brandColor: "#0866FF",
    blurb: "Direct communication, speed, product sense, and crisp tradeoffs.",
    logoComponent: MetaLogo
  },
  {
    slug: "amazon",
    name: "Amazon",
    brandColor: "#FF9900",
    blurb: "Leadership Principles, ownership, customer obsession, and operational rigor.",
    logoComponent: AmazonLogo
  },
  {
    slug: "apple",
    name: "Apple",
    brandColor: "#111827",
    blurb: "Craft, privacy, simplicity, and high-quality user experience decisions.",
    logoComponent: AppleLogo
  },
  {
    slug: "microsoft",
    name: "Microsoft",
    brandColor: "#7FBA00",
    blurb: "Growth mindset, collaboration, practical engineering, and customer impact.",
    logoComponent: MicrosoftLogo
  },
  {
    slug: "netflix",
    name: "Netflix",
    brandColor: "#E50914",
    blurb: "High ownership, judgment, candor, and freedom-and-responsibility thinking.",
    logoComponent: NetflixLogo
  },
  {
    slug: "stripe",
    name: "Stripe",
    brandColor: "#635BFF",
    blurb: "API design, edge cases, operational safety, and precise reasoning.",
    logoComponent: StripeLogo
  },
  {
    slug: "airbnb",
    name: "Airbnb",
    brandColor: "#FF385C",
    blurb: "Belonging, product empathy, marketplace thinking, and careful execution.",
    logoComponent: AirbnbLogo
  },
  {
    slug: "uber",
    name: "Uber",
    brandColor: "#000000",
    blurb: "Scale, reliability, marketplace dynamics, and decisive tradeoffs.",
    logoComponent: UberLogo
  },
  {
    slug: "linkedin",
    name: "LinkedIn",
    brandColor: "#0A66C2",
    blurb: "Professional identity, member value, systems thinking, and collaboration.",
    logoComponent: LinkedInLogo
  }
];

export function getCompany(slug: string) {
  return COMPANIES.find((company) => company.slug === slug);
}
