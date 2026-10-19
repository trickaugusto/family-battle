"use client";

import { motion } from "framer-motion";

import styles from "./finalists.module.css";

const COLORS = ["#d4ff3a", "#ffc53d", "#ff3d7f", "#f5f3ff"];
const PIECES = 40;

/** Confete determinístico (ângulo e distância pelo índice): nada de Math.random no render. */
const CONFETTI = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * Math.PI * 2;
  const dist = 320 + ((i * 53) % 280);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    rotate: (i * 47) % 360,
    color: COLORS[i % COLORS.length]!,
    delay: (i % 6) * 0.04,
  };
});

/**
 * Chuva de confete da revelação (mesma ideia do "VENDIDO!" do leilão, no
 * tamanho da TV). Camada fixa, `aria-hidden`, sem `pointer-events` — a cena
 * segue sendo quem anuncia o conteúdo. Com `prefers-reduced-motion` não
 * renderiza nada (sem movimento). `trigger` reinicia a animação a cada passo.
 */
export function RevealConfetti({ trigger, reduce }: { trigger: number; reduce: boolean }) {
  if (reduce) return null;
  return (
    <div className={styles.confettiLayer} aria-hidden="true">
      {CONFETTI.map((c, i) => (
        <motion.span
          key={`${trigger}:${i}`}
          className={styles.confetti}
          style={{ background: c.color }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: c.x, y: c.y + 520, opacity: 0, rotate: c.rotate + 360, scale: 1 }}
          transition={{ duration: 2.2, delay: 0.3 + c.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
