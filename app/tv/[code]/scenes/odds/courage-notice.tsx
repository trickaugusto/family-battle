"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { courageDropNotice } from "../../../../../lib/ui/tv/odds-view";
import styles from "./odds.module.css";

/** Quanto tempo o aviso de queda do bônus fica na tela. */
const NOTICE_MS = 5000;

/**
 * Aviso grande e passageiro quando o degrau do bônus de coragem cai. Guarda o
 * degrau anterior (`bonusPct`) num ref e, quando `courageDropNotice` devolve um
 * texto, mostra o banner por ~5 s. A primeira leitura não dispara nada.
 */
export function CourageNotice({ bonusPct }: { bonusPct: number }) {
  const reduce = useReducedMotion() ?? false;
  const prevRef = useRef<number | null>(null);
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = bonusPct;
    if (prev === null) return;
    const notice = courageDropNotice(prev, bonusPct);
    if (notice === null) return;
    setText(notice);
    const id = setTimeout(() => setText(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [bonusPct]);

  return (
    <AnimatePresence>
      {text !== null ? (
        <motion.div
          className={styles.courageNotice}
          role="status"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -24, scale: 0.9 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.95 }}
          transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 320, damping: 22 }}
        >
          {text}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
