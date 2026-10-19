"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

import { passCopy, type AuctionMoment } from "../../../../../lib/ui/auction-moment";
import { celebrationCopy } from "../../../../../lib/ui/sold-celebration";
import styles from "./tv-moment.module.css";

/** Quanto tempo o carimbo fica na tela antes de sumir sozinho. */
const SOLD_MS = 3_200;
const PASS_MS = 2_600;
const COLORS = ["#d4ff3a", "#ffc53d", "#ff3d7f", "#f5f3ff"];
const PIECES = 40;

/** Confete determinístico (ângulo e distância pelo índice), em escala de TV. */
const CONFETTI = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * Math.PI * 2;
  const dist = 320 + ((i * 37) % 280);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    rotate: (i * 47) % 360,
    color: COLORS[i % COLORS.length]!,
    delay: (i % 6) * 0.03,
  };
});

const DROPS = 16;

/** Chuvinha determinística do "SEM LANCE...". */
const RAIN = Array.from({ length: DROPS }, (_, i) => ({
  left: `${5 + ((i * 37) % 90)}%`,
  delay: (i % 6) * 0.16 + (i % 2) * 0.08,
  duration: 1.2 + (i % 3) * 0.25,
}));

function SadFace() {
  return (
    <svg
      className={styles.face}
      viewBox="0 0 48 48"
      fill="none"
      stroke="#a49fbf"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20" />
      <circle cx="17" cy="20" r="1.5" fill="#a49fbf" />
      <circle cx="31" cy="20" r="1.5" fill="#a49fbf" />
      <path d="M16 34c4-5 12-5 16 0" />
    </svg>
  );
}

function SoldLayer({ moment, reduce }: { moment: Extract<AuctionMoment, { kind: "sold" }>; reduce: boolean }) {
  const copy = celebrationCopy(moment.sale);
  return (
    <motion.div
      key={moment.key}
      className={`${styles.layer} ${styles.soldLayer}`}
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
              animate={{ x: c.x, y: c.y + 420, opacity: 0, rotate: c.rotate + 360, scale: 1.2 }}
              transition={{ duration: 1.9, delay: 0.25 + c.delay, ease: "easeOut" }}
            />
          ))}
      <motion.div
        className={`${styles.stamp} ${styles.soldStamp}`}
        initial={reduce ? { opacity: 0 } : { scale: 3.4, rotate: -26, opacity: 0 }}
        animate={
          reduce
            ? { opacity: 1 }
            : { scale: 1, rotate: -6, opacity: 1, x: [0, 0, -16, 16, -8, 8, 0] }
        }
        transition={
          reduce
            ? { duration: 0.3 }
            : {
                type: "spring",
                stiffness: 380,
                damping: 17,
                x: { type: "tween", ease: "easeInOut", delay: 0.3, duration: 0.5 },
              }
        }
      >
        <span className={styles.headline}>{copy.headline}</span>
        <span className={styles.sub}>{copy.sub}</span>
      </motion.div>
    </motion.div>
  );
}

function PassLayer({ moment, reduce }: { moment: Extract<AuctionMoment, { kind: "pass" }>; reduce: boolean }) {
  const copy = passCopy(moment.pass);
  return (
    <motion.div
      key={moment.key}
      className={`${styles.layer} ${styles.passLayer}`}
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
              animate={{ y: 1200, opacity: [0, 1, 1, 0] }}
              transition={{ duration: d.duration, delay: d.delay, ease: "linear" }}
            />
          ))}
      <motion.div
        initial={reduce ? { opacity: 0 } : { y: -200, opacity: 0 }}
        animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
        transition={
          reduce
            ? { duration: 0.3 }
            : { y: { type: "spring", stiffness: 110, damping: 15 }, opacity: { duration: 0.3 } }
        }
      >
        <motion.div
          className={`${styles.stamp} ${styles.passStamp}`}
          initial={{ rotate: -2, y: 0, scale: 1 }}
          animate={reduce ? { rotate: -2 } : { rotate: 5, y: 56, scale: 0.96 }}
          transition={reduce ? { duration: 0 } : { duration: 1.6, ease: "easeIn", delay: 0.6 }}
        >
          <SadFace />
          <span className={`${styles.headline} ${styles.passHeadline}`}>{copy.headline}</span>
          <span className={styles.sub}>{copy.sub}</span>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Camada grande das animações do leilão na TV ("VENDIDO!" e "SEM LANCE..."),
 * disparada pelo diff da leitura (via `useTvMoment`) e sem replay ao
 * recarregar. É `aria-hidden` e `pointer-events: none` (não é modal). Com
 * `prefers-reduced-motion` vira um fade seco. Fecha sozinha depois do tempo.
 */
export function TvAuctionMoment({ moment, onDone }: { moment: AuctionMoment | null; onDone: () => void }) {
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (!moment) return;
    const ms = moment.kind === "sold" ? SOLD_MS : PASS_MS;
    const t = window.setTimeout(onDone, ms);
    return () => window.clearTimeout(t);
  }, [moment, onDone]);

  return (
    <AnimatePresence>
      {moment?.kind === "sold" ? <SoldLayer moment={moment} reduce={reduce} /> : null}
      {moment?.kind === "pass" ? <PassLayer moment={moment} reduce={reduce} /> : null}
    </AnimatePresence>
  );
}
