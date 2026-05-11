type GradientMeshProps = {
  className?: string;
};

export function GradientMesh({ className = "" }: GradientMeshProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(99,102,241,0.15),transparent_50%),radial-gradient(circle_at_82%_18%,rgba(236,72,153,0.14),transparent_46%),radial-gradient(circle_at_52%_82%,rgba(139,92,246,0.12),transparent_44%),linear-gradient(180deg,#FAFAFA_0%,#F5F5F7_100%)]" />
      <div className="absolute left-[8%] top-[12%] h-48 w-48 rounded-full border border-white/70 bg-white/20 blur-[1px]" />
      <div className="absolute bottom-[8%] right-[10%] h-72 w-72 rounded-full border border-white/60 bg-white/20 blur-[1px]" />
    </div>
  );
}
