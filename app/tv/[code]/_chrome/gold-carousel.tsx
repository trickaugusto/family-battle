"use client";

import { useEffect, useRef, useState } from "react";

import { goldAt } from "../../../../lib/game/sponsorship";
import type { Sponsor } from "../../../../lib/server/read/sponsors";
import styles from "./chrome.module.css";

/**
 * Carrossel lateral da TV: um logo grande + slogan por vez, trocando pela cota
 * ouro a cada 6s. É dirigido por **um relógio** (um `setInterval` de 1s que
 * recalcula o tempo decorrido e deixa `goldAt` escolher), nunca por um índice
 * próprio — assim a TV e o celular, derivando do mesmo instante, mostram
 * sempre o mesmo patrocinador. Sem ouro, não renderiza nada.
 */
export function GoldCarousel({ golds }: { golds: readonly Sponsor[] }) {
  const startedAt = useRef<number>(Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const tick = (): void => setElapsedMs(Date.now() - startedAt.current);
    tick();
    const id = window.setInterval(tick, 1_000);
    return () => window.clearInterval(id);
  }, []);

  const current = goldAt(golds, elapsedMs);
  if (!current) return null;

  return (
    <aside className={styles.goldCarousel} aria-hidden>
      <span className={styles.goldKicker}>OFERECIMENTO</span>
      {current.logoUrl ? (
        <img src={current.logoUrl} alt="" className={styles.goldImg} />
      ) : (
        <span className={styles.goldName}>{current.name}</span>
      )}
      {current.slogan ? <span className={styles.goldSlogan}>{current.slogan}</span> : null}
    </aside>
  );
}
