"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

import type { AuctionPass } from "../../lib/server/read/auction";
import { passCopy } from "../../lib/ui/auction-moment";
import styles from "./no-bid-moment.module.css";

/** Quanto tempo o "SEM LANCE..." fica na tela antes de sumir sozinho. */
const DURATION_MS = 2_200;
const DROPS = 10;

/** Chuvinha determinística (posição e atraso pelo índice): nada de Math.random no render. */
const RAIN = Array.from({ length: DROPS }, (_, i) => ({
  left: `${6 + ((i * 37) % 88)}%`,
  delay: (i % 5) * 0.18 + (i % 2) * 0.09,
  duration: 1.1 + (i % 3) * 0.2,
}));

function SadFace() {
  return (
    <svg className={styles.face} viewBox="0 0 48 48" fill="none" stroke="var(--muted)" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <circle cx="24" cy="24" r="20" />
      <circle cx="17" cy="20" r="1.5" fill="var(--muted)" />
      <circle cx="31" cy="20" r="1.5" fill="var(--muted)" />
      <path d="M16 34c4-5 12-5 16 0" />
    </svg>
  );
}

/**
 * Animação "SEM LANCE..." do passe: carimbo cinza que cai devagar, murcha e
 * escorrega pra baixo sob uma chuvinha, e some sozinho. Camada fixa sem
 * `pointer-events` (não é modal, não rouba foco); quem anuncia é a região
 * viva do `AuctionMoments`. Com `prefers-reduced-motion` vira um fade simples.
 */
export function NoBidMoment({ pass, onDone }: { pass: AuctionPass | null; onDone: () => void }) {
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (!pass) return;
    const t = window.setTimeout(onDone, DURATION_MS);
    return () => window.clearTimeout(t);
  }, [pass, onDone]);

  const copy = pass ? passCopy(pass) : null;

  return (
    <AnimatePresence>
      {pass && copy ? (
        <motion.div
          key={`${pass.itemId}:${pass.passCount}`}
          className={styles.layer}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.3 : 0.2 }}
        >
          {reduce
            ? null
            : RAIN.map((d, i) => (
                <motion.span
                  key={i}
                  className={styles.drop}
                  style={{ left: d.left }}
                  initial={{ y: 0, opacity: 0 }}
                  animate={{ y: 900, opacity: [0, 1, 1, 0] }}
                  transition={{ duration: d.duration, delay: d.delay, ease: "linear" }}
                />
              ))}
          {/* Fora: cai devagar (mola mole). Dentro: murcha e escorrega. */}
          <motion.div
            initial={reduce ? { opacity: 0 } : { y: -120, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
            transition={
              reduce
                ? { duration: 0.3 }
                : { y: { type: "spring", stiffness: 120, damping: 14 }, opacity: { duration: 0.3 } }
            }
          >
            <motion.div
              className={styles.stamp}
              initial={{ rotate: -2, y: 0, scale: 1 }}
              animate={reduce ? { rotate: -2 } : { rotate: 6, y: 40, scale: 0.96 }}
              transition={reduce ? { duration: 0 } : { duration: 1.4, ease: "easeIn", delay: 0.5 }}
            >
              <SadFace />
              <span className={styles.headline}>{copy.headline}</span>
              <span className={styles.sub}>{copy.sub}</span>
            </motion.div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
