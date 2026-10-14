"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { OddsRead } from "../server/read/odds";
import type { WalletRead } from "../server/read/wallet";
import type { VotesRead } from "../server/read/votes";
import type { MeRead } from "../server/read/me";
import type { RevealRead } from "../server/read/reveal";
import type { TastingRead } from "../server/read/tasting";
import type { CheckinDish } from "../server/read/checkin";

/** Turbinada aparece com ≤3s de atraso enquanto a janela de apostas está aberta. */
const BOOST_POLL_MS = 3_000;

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}

/** Odds ao vivo. Repolla a cada 3s enquanto a janela está aberta (turbinadas). */
export function useOdds(code: string): UseQueryResult<OddsRead> {
  return useQuery({
    queryKey: ["odds", code],
    queryFn: () => fetchJson<OddsRead>(`/api/e/${code}/odds`),
    refetchInterval: (query) => {
      const data = query.state.data;
      const win = data?.window;
      if (!win) return false;
      return Date.now() < win.closesAtMs ? BOOST_POLL_MS : false;
    },
  });
}

export function useWallet(code: string): UseQueryResult<WalletRead> {
  return useQuery({ queryKey: ["wallet", code], queryFn: () => fetchJson<WalletRead>(`/api/e/${code}/wallet`) });
}

export function useVotes(code: string): UseQueryResult<VotesRead> {
  return useQuery({ queryKey: ["votes", code], queryFn: () => fetchJson<VotesRead>(`/api/e/${code}/votes`) });
}

export function useMe(code: string): UseQueryResult<MeRead> {
  return useQuery({ queryKey: ["me", code], queryFn: () => fetchJson<MeRead>(`/api/e/${code}/me`) });
}

export function useReveal(code: string): UseQueryResult<RevealRead> {
  return useQuery({ queryKey: ["reveal", code], queryFn: () => fetchJson<RevealRead>(`/api/e/${code}/reveal`) });
}

export function useTasting(code: string): UseQueryResult<TastingRead> {
  return useQuery({ queryKey: ["tasting", code], queryFn: () => fetchJson<TastingRead>(`/api/e/${code}/tasting`) });
}

export function useCheckinDishes(code: string): UseQueryResult<{ dishes: CheckinDish[] }> {
  return useQuery({
    queryKey: ["checkin", code],
    queryFn: () => fetchJson<{ dishes: CheckinDish[] }>(`/api/e/${code}/checkin`),
  });
}
