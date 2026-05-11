import { ImageResponse } from "next/og";
import { gradeStore, sessionStore } from "@/lib/storage";
import type { InterviewGrade } from "@/lib/grading";
import type { StripeQuestion } from "@/lib/interview-config";

export const runtime = "nodejs";
export const size = {
  width: 1200,
  height: 630
};
export const contentType = "image/png";

type OgImageProps = {
  params: Promise<{
    id: string;
  }>;
};

const verdictLabels: Record<InterviewGrade["verdict"], string> = {
  strong_hire: "Strong Hire",
  hire: "Hire",
  no_hire: "No Hire",
  strong_no_hire: "Strong No Hire"
};

const verdictColors: Record<InterviewGrade["verdict"], string> = {
  strong_hire: "#10b981",
  hire: "#84cc16",
  no_hire: "#f59e0b",
  strong_no_hire: "#ef4444"
};

export default async function ReportOpenGraphImage({ params }: OgImageProps) {
  const { id } = await params;
  const record = await sessionStore.get(id);

  if (!record) {
    return new ImageResponse(
      (
        <div style={canvasStyle}>
          <div style={eyebrowStyle}>Stripe Sig simulator</div>
          <div style={titleStyle}>Interview report not found</div>
        </div>
      ),
      size
    );
  }

  const persistedGrade = await gradeStore.get(id);
  const grade = (persistedGrade?.raw ?? record.grade) as InterviewGrade | null;
  const question = record.question as StripeQuestion | null;

  if (!grade) {
    return new ImageResponse(
      (
        <div style={canvasStyle}>
          <div style={glowOneStyle} />
          <div style={glowTwoStyle} />
          <div style={cardStyle}>
            <div style={eyebrowStyle}>Big tech interview simulator</div>
            <div style={titleStyle}>Grading in progress</div>
            <div style={subtitleStyle}>{question?.title ?? "Your report is being generated"}</div>
            <div style={footerStyle}>
              <span>Background worker</span>
              <span>Shareable report</span>
            </div>
          </div>
        </div>
      ),
      size
    );
  }
  const label = verdictLabels[grade.verdict] ?? "No Hire";
  const color = verdictColors[grade.verdict] ?? "#f59e0b";

  return new ImageResponse(
    (
      <div style={canvasStyle}>
        <div style={glowOneStyle} />
        <div style={glowTwoStyle} />
        <div style={cardStyle}>
          <div style={eyebrowStyle}>Stripe Sig simulator</div>
          <div style={reportRowStyle}>
            <div style={titleStyle}>{label}</div>
            <div style={{ ...scoreStyle, background: color }}>{grade.score_overall}/10</div>
          </div>
          <div style={subtitleStyle}>{question?.title ?? "AI-graded interview report"}</div>
          <div style={footerStyle}>
            <span>Real Stripe pass: {grade.would_real_stripe_pass_you ? "Yes" : "No"}</span>
            <span>Shareable report</span>
          </div>
        </div>
      </div>
    ),
    size
  );
}

const canvasStyle = {
  width: "1200px",
  height: "630px",
  display: "flex",
  position: "relative" as const,
  alignItems: "center",
  justifyContent: "center",
  background: "linear-gradient(135deg, #020617 0%, #0f172a 48%, #1e293b 100%)",
  color: "white",
  fontFamily: "Arial"
};

const glowOneStyle = {
  position: "absolute" as const,
  left: "70px",
  top: "40px",
  width: "330px",
  height: "330px",
  borderRadius: "999px",
  background: "rgba(251,146,60,0.22)",
  filter: "blur(18px)"
};

const glowTwoStyle = {
  position: "absolute" as const,
  right: "80px",
  bottom: "30px",
  width: "360px",
  height: "360px",
  borderRadius: "999px",
  background: "rgba(34,211,238,0.16)",
  filter: "blur(18px)"
};

const cardStyle = {
  width: "990px",
  height: "420px",
  display: "flex",
  flexDirection: "column" as const,
  justifyContent: "space-between",
  border: "1px solid rgba(255,255,255,0.16)",
  borderRadius: "44px",
  background: "rgba(15,23,42,0.86)",
  padding: "56px",
  boxShadow: "0 30px 80px rgba(0,0,0,0.34)"
};

const eyebrowStyle = {
  fontSize: "24px",
  letterSpacing: "0.22em",
  textTransform: "uppercase" as const,
  color: "#fdba74",
  fontWeight: 900
};

const reportRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "40px"
};

const titleStyle = {
  fontSize: "92px",
  letterSpacing: "-0.06em",
  lineHeight: 0.9,
  fontWeight: 900
};

const scoreStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "190px",
  height: "150px",
  borderRadius: "34px",
  color: "#020617",
  fontSize: "54px",
  fontWeight: 900
};

const subtitleStyle = {
  maxWidth: "780px",
  fontSize: "34px",
  lineHeight: 1.15,
  color: "#cbd5e1",
  fontWeight: 700
};

const footerStyle = {
  display: "flex",
  justifyContent: "space-between",
  color: "#94a3b8",
  fontSize: "24px",
  fontWeight: 700
};
