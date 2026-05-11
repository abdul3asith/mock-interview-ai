"use client";

import { motion } from "framer-motion";
import { GradientMesh } from "@/components/GradientMesh";
import { LandingClient } from "@/components/LandingClient";

const words = "Land your big tech SWE job.".split(" ");
const features = ["Behavioral", "DSA", "System Design"];
const differentiators = [
  "Interviewers tuned for company-specific signals, not generic chatbot vibes.",
  "Voice sessions with realistic pushback when answers get vague or unsafe.",
  "Harsh reports that tell you what to fix before the real loop."
];

export function AnimatedLanding() {
  return (
    <main className="relative min-h-screen overflow-hidden text-ink">
      <GradientMesh />
      <section className="mx-auto flex min-h-screen w-full max-w-7xl items-center px-6 py-16 sm:px-10">
        <div className="grid w-full gap-10 lg:grid-cols-[1.06fr_0.94fr] lg:items-center">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="text-sm font-bold uppercase tracking-[0.28em] text-ink-muted"
            >
              Big tech mock interviews
            </motion.p>

            <h1 className="mt-5 max-w-4xl text-6xl font-bold leading-[0.94] tracking-[-0.06em] sm:text-7xl lg:text-8xl">
              {words.map((word, index) => (
                <motion.span
                  key={`${word}-${index}`}
                  initial={{ opacity: 0, y: 34, filter: "blur(10px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ delay: 0.08 * index, type: "spring", stiffness: 260, damping: 26 }}
                  className="mr-[0.18em] inline-block"
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.42, type: "spring", stiffness: 300, damping: 30 }}
              className="mt-7 max-w-2xl text-xl font-medium leading-8 text-ink-muted"
            >
              Practice with AI interviewers tuned for Google, Meta, Amazon, and 7 more. Get brutally honest feedback. Walk in ready.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.54, type: "spring", stiffness: 300, damping: 30 }}
              className="mt-7 flex flex-wrap gap-3"
            >
              {features.map((feature) => (
                <span key={feature} className="rounded-full border border-white/70 bg-white/70 px-4 py-2 text-sm font-semibold text-ink shadow-card backdrop-blur-xl">
                  {feature}
                </span>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.66, type: "spring", stiffness: 300, damping: 30 }}
              className="mt-10"
            >
              <LandingClient />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 28 }}
            className="glass-card rounded-[2rem] p-5"
          >
            <div className="rounded-[1.5rem] border border-white/70 bg-white/75 p-5 shadow-card backdrop-blur-xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">Why it works</p>
              <div className="mt-6 space-y-4">
                {differentiators.map((item, index) => (
                  <motion.article
                    key={item}
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, delay: index * 0.5, ease: "easeInOut" }}
                    whileHover={{ scale: 1.02, boxShadow: "0 24px 80px rgba(139,92,246,0.18)" }}
                    whileTap={{ scale: 0.97 }}
                    className="rounded-2xl border border-white/70 bg-white/80 p-4 shadow-card backdrop-blur-xl"
                  >
                    <div className="flex gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-gradient text-sm font-black text-white shadow-glow">
                        {index + 1}
                      </span>
                      <p className="text-sm leading-6 text-ink-muted">{item}</p>
                    </div>
                  </motion.article>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-white/70 bg-gradient-to-r from-indigo-50 via-violet-50 to-pink-50 p-4 text-sm font-medium leading-6 text-ink">
                We help you land your entry-level software engineering job at big tech.
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </main>
  );
}
