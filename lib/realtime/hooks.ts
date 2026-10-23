"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { personKey } from "../ui/person-query-key";
import type { OddsRead } from "../server/read/odds";
import type { WalletRead } from "../server/read/wallet";
import type { VotesRead } from "../server/read/votes";
import type { MeRead } from "../server/read/me";
import type { RevealRead } from "../server/read/reveal";
import type { TastingRead } from "../server/read/tasting";
import type { CheckinDish } from "../server/read/checkin";
import type { AuctionRead } from "../server/read/auction";
import type { ShowcaseRead } from "../server/read/showcase";
import type { GiftsRead } from "../server/read/gifts";
import type { SponsorsRead } from "../server/read/sponsors";
import type { ClosingRead } from "../server/read/closing";

/** Odds (oscilação de 5 a 15 s, D19) e turbinadas com ≤2 s de atraso enquanto a janela está aberta. */
const BOOST_POLL_MS = 2_000;

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}

/** Odds ao vivo. Repolla a cada 3s enquanto a janela está aberta (turbinadas). */
export function useOdds(code: string, identity: string): UseQueryResult<OddsRead> {
  return useQuery({
    queryKey: personKey("odds", code, identity),
    queryFn: () => fetchJson<OddsRead>(`/api/e/${code}/odds`),
    refetchInterval: (query) => {
      const data = query.state.data;
      const win = data?.window;
      if (!win) return false;
      return Date.now() < win.closesAtMs ? BOOST_POLL_MS : false;
    },
  });
}

export function useWallet(code: string, identity: string): UseQueryResult<WalletRead> {
  return useQuery({
    queryKey: personKey("wallet", code, identity),
    queryFn: () => fetchJson<WalletRead>(`/api/e/${code}/wallet`),
  });
}

export function useVotes(code: string, identity: string): UseQueryResult<VotesRead> {
  return useQuery({
    queryKey: personKey("votes", code, identity),
    queryFn: () => fetchJson<VotesRead>(`/api/e/${code}/votes`),
  });
}

export function useMe(code: string, identity: string): UseQueryResult<MeRead> {
  return useQuery({
    queryKey: personKey("me", code, identity),
    queryFn: () => fetchJson<MeRead>(`/api/e/${code}/me`),
  });
}

export function useReveal(code: string, identity: string): UseQueryResult<RevealRead> {
  return useQuery({
    queryKey: personKey("reveal", code, identity),
    queryFn: () => fetchJson<RevealRead>(`/api/e/${code}/reveal`),
  });
}

export function useTasting(code: string, identity: string): UseQueryResult<TastingRead> {
  return useQuery({
    queryKey: personKey("tasting", code, identity),
    queryFn: () => fetchJson<TastingRead>(`/api/e/${code}/tasting`),
  });
}

export function useCheckinDishes(code: string, identity: string): UseQueryResult<{ dishes: CheckinDish[] }> {
  return useQuery({
    queryKey: personKey("checkin", code, identity),
    queryFn: () => fetchJson<{ dishes: CheckinDish[] }>(`/api/e/${code}/checkin`),
  });
}

/** Martelo, vendas e ranking do leilão (recarregado pelo aviso `auction`). */
export function useAuction(code: string, identity: string): UseQueryResult<AuctionRead> {
  return useQuery({
    queryKey: personKey("auction", code, identity),
    queryFn: () => fetchJson<AuctionRead>(`/api/e/${code}/auction`),
  });
}

/** Vitrine de revenda e os meus presentes. */
export function useShowcase(code: string, identity: string): UseQueryResult<ShowcaseRead> {
  return useQuery({
    queryKey: personKey("showcase", code, identity),
    queryFn: () => fetchJson<ShowcaseRead>(`/api/e/${code}/showcase`),
  });
}

/** Presentes do leilão pro painel do organizador. */
export function useGifts(code: string, identity: string): UseQueryResult<GiftsRead> {
  return useQuery({
    queryKey: personKey("gifts", code, identity),
    queryFn: () => fetchJson<GiftsRead>(`/api/e/${code}/gifts`),
  });
}

/** Patrocinadores do evento (chrome da TV e oferecimento master do celular). */
export function useSponsors(code: string, identity: string): UseQueryResult<SponsorsRead> {
  return useQuery({
    queryKey: personKey("sponsors", code, identity),
    queryFn: () => fetchJson<SponsorsRead>(`/api/e/${code}/sponsors`),
  });
}

/** Encerramento: ranking de diversão, troféus, saldos finais e o pote. */
export function useClosing(code: string, identity: string): UseQueryResult<ClosingRead> {
  return useQuery({
    queryKey: personKey("closing", code, identity),
    queryFn: () => fetchJson<ClosingRead>(`/api/e/${code}/closing`),
  });
}
