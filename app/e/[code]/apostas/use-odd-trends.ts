"use client";

import { useEffect, useRef, useState } from "react";

import { oddTrend, type OddTrend } from "../../../../lib/ui/odd-trend";

/** Quanto tempo a seta ↑/↓ fica visível depois que a odd muda. */
const TREND_TTL_MS = 2_000;

/**
 * Seta ↑/↓ por opção, comparando a odd de agora com a da leitura anterior
 * (`oddTrend` puro). Cada mudança reacende a seta por ~2 s; passado o prazo ela
 * some sozinha, mesmo que o polling pause. `optionId → oddBp` é o mapa das odds
 * exibidas no instante (já com `driftPct`, bônus e turbinada).
 */
export function useOddTrends(oddByOption: ReadonlyMap<string, number>): ReadonlyMap<string, OddTrend> {
  const prevRef = useRef<Map<string, number>>(new Map());
  const [trends, setTrends] = useState<Map<string, OddTrend>>(new Map());

  useEffect(() => {
    const prev = prevRef.current;
    const next = new Map<string, OddTrend>();
    let changed = false;
    for (const [id, oddBp] of oddByOption) {
      const t = oddTrend(prev.has(id) ? (prev.get(id) ?? null) : null, oddBp);
      if (t !== "flat") {
        next.set(id, t);
        changed = true;
      }
    }
    prevRef.current = new Map(oddByOption);
    if (!changed) return;
    setTrends(next);
    const timer = setTimeout(() => setTrends(new Map()), TREND_TTL_MS);
    return () => clearTimeout(timer);
  }, [oddByOption]);

  return trends;
}
