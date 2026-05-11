"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

const FREE_INTERVIEW_KEY = "stripe-sig-free-interview-used";

export function LandingClient() {
  const [hasUsedFreeInterview, setHasUsedFreeInterview] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setHasUsedFreeInterview(localStorage.getItem(FREE_INTERVIEW_KEY) === "true");
      setIsLoaded(true);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const markFreeInterviewUsed = () => {
    localStorage.setItem(FREE_INTERVIEW_KEY, "true");
    setHasUsedFreeInterview(true);
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <motion.div
        whileHover={{ scale: 1.02, boxShadow: "0 24px 80px rgba(139,92,246,0.28)" }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="rounded-full"
      >
        <Link
          href="/select-company"
          onClick={markFreeInterviewUsed}
          className="focus-ring inline-flex justify-center rounded-full bg-accent-gradient px-7 py-4 text-sm font-bold uppercase tracking-[0.16em] text-white shadow-glow transition"
        >
          {isLoaded && hasUsedFreeInterview ? "Start another interview" : "Start your mock interview"}
        </Link>
      </motion.div>
      <p className="max-w-xs text-xs font-medium leading-5 text-ink-muted">
        {isLoaded && hasUsedFreeInterview
          ? "This browser has used the free marker. Local testing still works."
          : "No signup for the MVP. Your browser remembers the free interview marker."}
      </p>
    </div>
  );
}
