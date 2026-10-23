"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { newlyBoosted } from "../../../../../lib/ui/tv/odds-view";
import styles from "./odds.module.css";

/** Quanto tempo o destaque "ODD TURBINADA!" fica na tela. */
const NOTICE_MS = 4000;

/**
 * Destaque chamativo e passageiro quando uma opção vira turbinada. Recebe os
 * optionIds turbinados agora e um rótulo por id; guarda o conjunto anterior num
 * ref e, quando `newlyBoosted` acha entradas novas, anuncia a primeira por
 * ~4 s ("ODD TURBINADA!" + o rótulo). A primeira leitura não dispara nada.
 */
export function TurboNotice({
  boostedIds,
  labelById,
}: {
  boostedIds: string[];
  labelById: Record<string, string>;
}) {
  const reduce = useReducedMotion() ?? false;
  const prevRef = useRef<string[] | null>(null);
  const [label, setLabel] = useState<string | null>(null);

  const key = boostedIds.join(",");
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = boostedIds;
    if (prev === null) return;
    const fresh = newlyBoosted(prev, boostedIds);
    const first = fresh[0];
    if (first === undefined) return;
    setLabel(labelById[first] ?? "");
    const id = setTimeout(() => setLabel(null), NOTICE_MS);
    return () => clearTimeout(id);
    // `key` recomputa o efeito só quando o conjunto turbinado muda.
  }, [key]);

  return (
    <AnimatePresence>
      {label !== null ? (
        <motion.div
          className={styles.turboNotice}
          role="status"
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7, rotate: -4 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
          transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 340, damping: 18 }}
        >
          <span className={styles.turboNoticeBolt} aria-hidden>
            ⚡
          </span>
          ODD TURBINADA!{label ? ` ${label}` : ""}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
