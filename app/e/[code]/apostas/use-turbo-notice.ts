"use client";

import { useEffect, useRef, useState } from "react";

import { optionLabel } from "../../../../lib/ui/bet-ticket-view";
import type { OddsOption } from "../../../../lib/server/read/odds";
import { newlyBoosted } from "./apostas-highlights";

/** Quanto tempo o aviso de turbinada nova fica no topo. */
const NOTICE_TTL_MS = 4_000;

/**
 * Aviso curto quando entra uma turbinada nova (D19): compara as opções
 * turbinadas de agora com as da leitura anterior (`newlyBoosted` puro) e, se
 * surgiu alguma, mostra "Odd turbinada na opção #N!" por alguns segundos. A
 * primeira leitura nunca dispara (nada é "novo"). `marketKey` reinicia a
 * memória ao trocar de mercado, pra não herdar turbinadas de outra aba.
 */
export function useTurboNotice(options: OddsOption[], marketKey: string): string | null {
  const prevRef = useRef<string[] | null>(null);
  const prevMarketRef = useRef<string>(marketKey);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const boostedNow = options.filter((o) => o.boosted).map((o) => o.optionId);
    if (prevMarketRef.current !== marketKey) {
      prevMarketRef.current = marketKey;
      prevRef.current = boostedNow;
      setNotice(null);
      return;
    }
    const fresh = newlyBoosted(prevRef.current, boostedNow);
    prevRef.current = boostedNow;
    if (fresh.length === 0) return;
    const labels = fresh
      .map((id) => options.find((o) => o.optionId === id))
      .filter((o): o is OddsOption => o !== undefined)
      .map((o) => optionLabel(o));
    setNotice(`Odd turbinada na opção ${labels.join(", ")}!`);
    const timer = setTimeout(() => setNotice(null), NOTICE_TTL_MS);
    return () => clearTimeout(timer);
  }, [options, marketKey]);

  return notice;
}
