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
  /** "Mais ricos agora": sem o organizador (D21). */
  ranking: RankingRow[];
  /** "Quem levou?" do leiloeiro: todo mundo, organizador incluído (ele pode comprar). */
  buyers: RankingRow[];
  /** Os próximos da fila, depois do que está no martelo. */
  upcoming: AuctionUpcoming[];
  /** Revendas da vitrine, mais recentes primeiro. */
  resales: AuctionResale[];
}

const RECENT = 20;
/** Quantos o "A seguir" da TV mostra. */
const UPCOMING = 6;

type RankingDbRow = { participant_id: string; name: string; balance: number };

function counts(items: ItemRow[]): AuctionRead["counts"] {
  const by = (s: string): number => items.filter((i) => i.status === s).length;
  return { total: items.length, queued: by("queued"), sold: by("sold"), removed: by("removed"), unsold: by("unsold") };
}

/** Fila na ordem do martelo: `queue_pos`, depois número (mesma regra do servidor). */
function queue(items: ItemRow[]): ItemRow[] {
  return items.filter((i) => i.status === "queued").sort((a, b) => a.queue_pos - b.queue_pos || a.number - b.number);
}

/** Item no martelo: o primeiro da fila. */
function current(items: ItemRow[]): AuctionRead["current"] {
  const next = queue(items)[0];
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

type ResaleRow = { item_id: string; seller_id: string; buyer_id: string; price: number; created_at: string };

/** Revendas da vitrine (RLS `read_in_event`), mais recentes primeiro. */
async function resales(client: SupabaseClient, items: ItemRow[], people: Map<string, { name: string; role: string }>) {
  if (items.length === 0) return [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const rows = unwrap<ResaleRow[]>(
    await client
      .from("resales")
      .select("item_id, seller_id, buyer_id, price, created_at")
      .in("item_id", [...byId.keys()])
      .order("created_at", { ascending: false }),
    "resales",
  );
  return (rows ?? []).map(
    (r): AuctionResale => ({
      itemId: r.item_id,
      number: byId.get(r.item_id)?.number ?? 0,
      name: byId.get(r.item_id)?.opened_name ?? null,
      sellerName: people.get(r.seller_id)?.name ?? "—",
      buyerName: people.get(r.buyer_id)?.name ?? "—",
      price: r.price,
      atMs: new Date(r.created_at).getTime(),
    }),
  );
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
  const buyers = (ranking ?? []).map((r) => ({ participantId: r.participant_id, name: r.name, balance: r.balance }));
  const sold = sales(items, people, meId);
  const live = ev.phase === "auction" || ev.phase === "closed";

  return {
    phase: ev.phase,
    serverNowMs: Date.now(),
    meId,
    current: ev.phase === "auction" ? current(items) : null,
    counts: counts(items),
    lastSale: sold[0] ?? null,
    recentSales: sold.slice(0, RECENT),
    lastPass: lastPass(items),
    ranking: buyers.filter((r) => people.get(r.participantId)?.role !== "admin"),
    buyers,
    // "A seguir": só com o martelo de pé, sem o que já está nele.
    upcoming:
      ev.phase === "auction"
        ? queue(items).slice(1, 1 + UPCOMING).map((i) => ({ itemId: i.id, number: i.number }))
        : [],
    resales: live ? await resales(client, items, people) : [],
  };
}
