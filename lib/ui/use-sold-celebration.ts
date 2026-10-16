"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { AuctionSale } from "../server/read/auction";
import { useAuction } from "../realtime/hooks";
import { shouldCelebrate } from "./sold-celebration";

const MAX_SEEN = 100;
/** Padrão de vibração do "VENDIDO!" (Android; iPhone/Safari não vibra). */
const VIBRATION = [60, 40, 160];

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
 * Venda da casa que deve tocar o "VENDIDO!" agora (ou null). Na primeira
 * carga marca as vendas que já existiam como vistas, sem animar; depois anima
 * cada venda nova uma vez por aparelho (vistos no `localStorage`).
 */
export function useSoldCelebration(
  code: string,
  identity: string,
): { sale: AuctionSale | null; dismiss: () => void } {
  const auction = useAuction(code, identity);
  const [sale, setSale] = useState<AuctionSale | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const data = auction.data;
  useEffect(() => {
    if (!data) return;
    if (seen.current === null) {
      seen.current = loadSeen(code);
      for (const s of data.recentSales) seen.current.add(s.itemId);
      saveSeen(code, seen.current);
      return;
    }
    const last = data.lastSale;
    if (!last || !shouldCelebrate(last, seen.current, data.serverNowMs)) return;
    seen.current.add(last.itemId);
    saveSeen(code, seen.current);
    setSale(last);
    navigator.vibrate?.(VIBRATION);
  }, [code, data]);

  const dismiss = useCallback(() => setSale(null), []);
  return { sale, dismiss };
}
