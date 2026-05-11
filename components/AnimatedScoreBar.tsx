"use client";

import { motion } from "framer-motion";

export function AnimatedScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold text-ink-muted">{label}</span>
        <span className="font-bold text-ink">{value}/10</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-black/5">
        <motion.div
          className="h-full rounded-full bg-accent-gradient"
          initial={{ width: 0 }}
          whileInView={{ width: `${value * 10}%` }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 180, damping: 24 }}
        />
      </div>
    </div>
  );
}
