"use client";

import { motion } from "framer-motion";
import Link from "next/link";

type SelectionCardProps = {
  href: string;
  title: string;
  description: string;
  accentColor?: string;
  index?: number;
  children?: React.ReactNode;
};

export function SelectionCard({ href, title, description, accentColor = "#8B5CF6", index = 0, children }: SelectionCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.045, type: "spring", stiffness: 300, damping: 30 }}
      whileHover={{ scale: 1.02, boxShadow: `0 24px 90px ${hexToRgba(accentColor, 0.18)}` }}
      whileTap={{ scale: 0.97 }}
      className="group rounded-[1.7rem]"
    >
      <Link href={href} className="focus-ring glass-card block h-full rounded-[1.7rem] p-5 transition">
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>{children}</div>
            <span
              className="h-3 w-3 rounded-full transition group-hover:scale-150"
              style={{ backgroundColor: accentColor, boxShadow: `0 0 30px ${hexToRgba(accentColor, 0.8)}` }}
            />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.03em] text-ink">{title}</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">{description}</p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace("#", "");
  const bigint = parseInt(normalized.length === 3 ? normalized.split("").map((char) => char + char).join("") : normalized, 16);
  const red = (bigint >> 16) & 255;
  const green = (bigint >> 8) & 255;
  const blue = bigint & 255;

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
