"use client";

import { motion } from "framer-motion";

export function FloatingLogo({ children, index }: { children: React.ReactNode; index: number }) {
  return (
    <motion.div
      animate={{ y: [0, -8, 0] }}
      transition={{ duration: 4.2, repeat: Infinity, delay: index * 0.18, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}
