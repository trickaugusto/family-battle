"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useAuction } from "../realtime/hooks";
import { initialSeenKeys, momentVibration, nextMoment, type AuctionMoment } from "./auction-moment";

const MAX_SEEN = 100;

/** Mesma chave da época do "VENDIDO!" só: os vistos antigos continuam valendo. */
function storageKey(code: string): string {
  return `fb:sold-seen:${code}`;
}

function loadSeen(code: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(storageKey(code));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function saveSeen(code: string, seen: Set<string>): void {
  try {
    window.localStorage.setItem(storageKey(code), JSON.stringify([...seen].slice(-MAX_SEEN)));
  } catch {
    // Storage cheio ou bloqueado: no pior caso a animação repete uma vez.
  }
}

/**
 * Momento do leilão que deve tocar agora ("VENDIDO!" ou "SEM LANCE...", ou
 * null). Na primeira carga marca o que já existia como visto, sem animar;
 * depois toca cada venda/passe novo uma vez por aparelho (vistos no
 * `localStorage`).
 */
export function useAuctionMoment(
  code: string,
  identity: string,
): { moment: AuctionMoment | null; dismiss: () => void } {
  const auction = useAuction(code, identity);
  const [moment, setMoment] = useState<AuctionMoment | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const data = auction.data;
  useEffect(() => {
    if (!data) return;
    if (seen.current === null) {
      seen.current = loadSeen(code);
      for (const key of initialSeenKeys(data)) seen.current.add(key);
      saveSeen(code, seen.current);
      return;
    }
    const next = nextMoment(data, seen.current);
    if (!next) return;
    seen.current.add(next.key);
    saveSeen(code, seen.current);
    setMoment(next);
    navigator.vibrate?.(momentVibration(next.kind));
  }, [code, data]);

  const dismiss = useCallback(() => setMoment(null), []);
  return { moment, dismiss };
}
