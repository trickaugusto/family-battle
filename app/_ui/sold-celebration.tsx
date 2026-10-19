"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

import type { AuctionSale } from "../../lib/server/read/auction";
import { celebrationCopy } from "../../lib/ui/sold-celebration";
import styles from "./sold-celebration.module.css";

/** Quanto tempo o "VENDIDO!" fica na tela antes de sumir sozinho. */
const DURATION_MS = 2_800;
const COLORS = ["#d4ff3a", "#ffc53d", "#ff3d7f", "#f5f3ff"];
const PIECES = 28;

/** Confete determinístico (ângulo e distância pelo índice): nada de Math.random no render. */
const CONFETTI = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * Math.PI * 2;
  const dist = 140 + ((i * 37) % 120);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    rotate: (i * 47) % 360,
    color: COLORS[i % COLORS.length]!,
    delay: (i % 5) * 0.03,
  };
});

/**
 * Animação "VENDIDO!" de venda da casa: carimbo que entra girando e
 * encolhendo, com tremida e confete, e some sozinho. Camada fixa sem
 * `pointer-events` (não é modal, não rouba foco); quem anuncia é a região
 * viva do `AuctionMoments`. Com `prefers-reduced-motion` vira um fade simples.
 */
export function SoldCelebration({ sale, onDone }: { sale: AuctionSale | null; onDone: () => void }) {
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (!sale) return;
    const t = window.setTimeout(onDone, DURATION_MS);
    return () => window.clearTimeout(t);
  }, [sale, onDone]);

  const copy = sale ? celebrationCopy(sale) : null;

  return (
    <AnimatePresence>
      {sale && copy ? (
        <motion.div
          key={sale.itemId}
          className={`${styles.layer} ${sale.toMe ? styles.mine : ""}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.3 : 0.15 }}
        >
          {reduce
            ? null
            : CONFETTI.map((c, i) => (
                <motion.span
                  key={i}
                  className={styles.confetti}
                  style={{ background: c.color }}
                  initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
                  animate={{ x: c.x, y: c.y + 220, opacity: 0, rotate: c.rotate + 360, scale: 1 }}
                  transition={{ duration: 1.6, delay: 0.25 + c.delay, ease: "easeOut" }}
                  aria-hidden
                />
              ))}
          <motion.div
            className={styles.stamp}
            initial={reduce ? { opacity: 0 } : { scale: 3.2, rotate: -28, opacity: 0 }}
            animate={
              reduce
                ? { opacity: 1 }
                : { scale: 1, rotate: -8, opacity: 1, x: [0, 0, -10, 10, -6, 6, 0] }
            }
            transition={
              reduce
                ? { duration: 0.3 }
                : {
                    type: "spring",
                    stiffness: 420,
                    damping: 18,
                    x: { type: "tween", ease: "easeInOut", delay: 0.3, duration: 0.45 },
                  }
            }
          >
            <span className={styles.headline}>{copy.headline}</span>
            <span className={styles.sub}>{copy.sub}</span>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
