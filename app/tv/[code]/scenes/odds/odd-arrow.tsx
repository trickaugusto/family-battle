"use client";

import { useEffect, useRef, useState } from "react";

import { oddTrend } from "../../../../../lib/ui/tv/odds-view";
import styles from "./odds.module.css";

/** Quanto tempo a seta ↑/↓ fica na tela depois de a odd mudar. */
const ARROW_MS = 2000;

/**
 * Seta passageira ao lado da odd: verde ↑ quando subiu, vermelha ↓ quando
 * caiu, por ~2 s. Guarda a leitura anterior da própria opção (`oddBp`) num ref,
 * então cada `<OddArrow>` rastreia uma opção pelo seu lugar na árvore (a chave
 * `optionId` na lista garante a identidade). A primeira leitura não mostra nada.
 */
export function OddArrow({ oddBp }: { oddBp: number }) {
  const prevRef = useRef<number | null>(null);
  const [dir, setDir] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const trend = oddTrend(prevRef.current, oddBp);
    prevRef.current = oddBp;
    if (trend === null) return;
    setDir(trend);
    const id = setTimeout(() => setDir(null), ARROW_MS);
    return () => clearTimeout(id);
  }, [oddBp]);

  if (dir === null) return null;
  return (
    <span
      className={`${styles.arrow} ${dir === "up" ? styles.arrowUp : styles.arrowDown}`}
      aria-label={dir === "up" ? "odd subiu" : "odd caiu"}
    >
      {dir === "up" ? "▲" : "▼"}
    </span>
  );
}
