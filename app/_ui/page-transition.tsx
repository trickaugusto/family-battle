"use client";

import { MotionConfig, motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Transição de entrada por rota (fade + leve subida, ~180ms). Montado num
 * `template.tsx`, que remonta a cada navegação. `MotionConfig reducedMotion`
 * faz o framer respeitar `prefers-reduced-motion` automaticamente.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
