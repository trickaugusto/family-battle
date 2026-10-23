"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useAuction } from "../../../../../lib/realtime/hooks";
import { type AuctionMoment } from "../../../../../lib/ui/auction-moment";
import { tvAuctionMoment } from "../../../../../lib/ui/tv/auction-view";

const MAX_SEEN = 100;

/** Balde de vistos próprio da TV: nunca compartilha com o celular do mesmo navegador. */
function storageKey(code: string): string {
  return `fb:tv-sold-seen:${code}`;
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
 * Momento do leilão a tocar na TV agora ("VENDIDO!" ou "SEM LANCE...", ou
 * null). Primeira carga marca o que já existia como visto, sem animar; depois
 * toca cada venda/passe novo uma vez. A detecção é pura (`tvAuctionMoment`);
 * aqui mora só o estado e o `localStorage` com a chave `fb:tv-sold-seen`.
 */
export function useTvMoment(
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
      // Primeira carga: une os vistos guardados com o que já aconteceu agora
      // (sem replay), passando `null` pra pegar o `initialSeenKeys` da leitura.
      const stored = loadSeen(code);
      const fresh = tvAuctionMoment(data, null).seen;
      const merged = new Set([...stored, ...fresh]);
      seen.current = merged;
      saveSeen(code, merged);
      return;
    }
    const result = tvAuctionMoment(data, seen.current);
    seen.current = result.seen;
    if (!result.moment) return;
    saveSeen(code, result.seen);
    setMoment(result.moment);
  }, [code, data]);

  const dismiss = useCallback(() => setMoment(null), []);
  return { moment, dismiss };
}
