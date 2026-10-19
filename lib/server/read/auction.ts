import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveEvent } from "./event";
import { auctionGameId, loadItems, loadPeople, myParticipantId, type ItemRow } from "./auction-common";
import { unwrap } from "./unwrap";

export interface AuctionSale {
  itemId: string;
  number: number;
  buyerId: string;
  buyerName: string;
  price: number;
  soldAtMs: number;
  toMe: boolean;
  toAdmin: boolean;
}

/** Último "Sem lance": base da animação "SEM LANCE..." (R12, como a venda). */
export interface AuctionPass {
  itemId: string;
  number: number;
  passCount: number;
  removed: boolean;
  passedAtMs: number;
}

/** Próximo da fila, pro "A seguir" da TV. */
export interface AuctionUpcoming {
  itemId: string;
  number: number;
}

/** Revenda entre participantes, pra lista "VENDAS E REVENDAS" da TV. */
export interface AuctionResale {
  itemId: string;
  number: number;
  /** Nome registrado do presente, se o comprador registrou. */
  name: string | null;
  sellerName: string;
  buyerName: string;
  price: number;
  atMs: number;
}

export interface RankingRow {
  participantId: string;
  name: string;
  balance: number;
}

export interface AuctionRead {
  phase: string;
  serverNowMs: number;
  meId: string | null;
  current: { itemId: string; number: number; startBid: number; passCount: number } | null;
  counts: { total: number; queued: number; sold: number; removed: number; unsold: number };
  lastSale: AuctionSale | null;
  recentSales: AuctionSale[];
  lastPass: AuctionPass | null;
  ranking: RankingRow[];
  /** Os próximos da fila, depois do que está no martelo. */
  upcoming: AuctionUpcoming[];
  /** Revendas da vitrine, mais recentes primeiro. */
  resales: AuctionResale[];
}

const RECENT = 5;

type RankingDbRow = { participant_id: string; name: string; balance: number };

function counts(items: ItemRow[]): AuctionRead["counts"] {
  const by = (s: string): number => items.filter((i) => i.status === s).length;
  return { total: items.length, queued: by("queued"), sold: by("sold"), removed: by("removed"), unsold: by("unsold") };
}

/** Item no martelo: o `queued` de menor `queue_pos` (mesma regra do servidor). */
function current(items: ItemRow[]): AuctionRead["current"] {
  const next = items
    .filter((i) => i.status === "queued")
    .sort((a, b) => a.queue_pos - b.queue_pos || a.number - b.number)[0];
  return next
    ? { itemId: next.id, number: next.number, startBid: next.start_bid, passCount: next.pass_count }
    : null;
}

function sales(items: ItemRow[], people: Map<string, { name: string; role: string }>, meId: string | null) {
  return items
    .filter((i) => i.sold_at !== null && i.buyer_id !== null && i.price !== null)
    .map(
      (i): AuctionSale => ({
        itemId: i.id,
        number: i.number,
        buyerId: i.buyer_id!,
        buyerName: people.get(i.buyer_id!)?.name ?? "—",
        price: i.price!,
        soldAtMs: new Date(i.sold_at!).getTime(),
        toMe: i.buyer_id === meId,
        toAdmin: people.get(i.buyer_id!)?.role === "admin",
      }),
    )
    .sort((a, b) => b.soldAtMs - a.soldAtMs);
}

/** Passe mais recente (`passed_at` é sobrescrito a cada "Sem lance"). */
function lastPass(items: ItemRow[]): AuctionPass | null {
  let latest: AuctionPass | null = null;
  for (const i of items) {
    if (i.passed_at === null) continue;
    const passedAtMs = new Date(i.passed_at).getTime();
    if (latest && latest.passedAtMs >= passedAtMs) continue;
    latest = { itemId: i.id, number: i.number, passCount: i.pass_count, removed: i.status === "removed", passedAtMs };
  }
  return latest;
}

/**
 * Estado público do leilão (RLS `read_in_event`): presente no martelo,
 * contadores, últimas vendas (base da animação "VENDIDO!"), o último
 * "Sem lance" (base da animação "SEM LANCE...") e o ranking de
 * saldos (`balance_ranking`, vazio antes de `auction`).
 */
export async function readAuction(client: SupabaseClient, code: string): Promise<AuctionRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await auctionGameId(client, ev.id);
  if (!gameId) return null;

  const [items, people, meId] = await Promise.all([loadItems(client, gameId), loadPeople(client), myParticipantId(client)]);
  const ranking = unwrap<RankingDbRow[]>(await client.rpc("balance_ranking", { p_event_id: ev.id }), "balance_ranking");
  const sold = sales(items, people, meId);

  return {
    phase: ev.phase,
    serverNowMs: Date.now(),
    meId,
    current: ev.phase === "auction" ? current(items) : null,
    counts: counts(items),
    lastSale: sold[0] ?? null,
    recentSales: sold.slice(0, RECENT),
    lastPass: lastPass(items),
    ranking: (ranking ?? []).map((r) => ({ participantId: r.participant_id, name: r.name, balance: r.balance })),
    // Contratos declarados na Task 2 do Plano 7; a Task 9 os preenche.
    upcoming: [],
    resales: [],
  };
}
