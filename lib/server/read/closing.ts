import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { AwardKind } from "../../game/awards";
import { splitPot } from "../../game/pot";
import { signMediaUrls } from "../media/sign";
import { auctionGameId, loadItems, loadPeople } from "./auction-common";
import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

/**
 * Encerramento (regras de negócio § Encerramento): ranking de diversão,
 * troféus oficiais com o patrocinador que bancou, saldo final de todo mundo e
 * o pote em dinheiro (`splitPot`, só exibido — o pagamento é por Pix).
 */

export interface AwardRow {
  kind: AwardKind;
  /** Nome oficial do troféu ("Paladar de ouro"). */
  title: string;
  winnerName: string | null;
  sponsorName: string | null;
  prizeText: string | null;
}

export interface ClosingGift {
  number: number;
  price: number;
  buyerName: string;
  /** O que era, se o comprador registrou. */
  openedName: string | null;
  photoUrl: string | null;
}

export interface ClosingBalance {
  participantId: string;
  name: string;
  balance: number;
}

export interface ClosingRead {
  phase: string;
  counts: { sold: number; resales: number };
  richest: { name: string; balance: number } | null;
  poorest: { name: string; balance: number } | null;
  topGift: ClosingGift | null;
  awards: AwardRow[];
  balances: ClosingBalance[];
  /** Null com menos de 2 cozinheiros pagos (não há pote a dividir). */
  pot: { potCents: number; firstCents: number; secondCents: number } | null;
}

/** Nomes oficiais (regras de negócio § Patrocinadores e troféus), em ordem fixa. */
const AWARD_TITLES: readonly [AwardKind, string][] = [
  ["best_palate", "Paladar de ouro"],
  ["best_bettor", "Rei/rainha da aposta"],
  ["fair_judge", "Jurado justo"],
];

type People = Map<string, { name: string; role: string }>;
type AwardDbRow = { kind: AwardKind; winner_id: string | null; sponsor_id: string | null; prize_text: string | null };

/**
 * Pote em dinheiro: inscrição × cozinheiros pagos. Público em qualquer fase —
 * as cenas de odds e das revelações também o mostram. `splitPot` lança com
 * menos de 2 cozinheiros pagos; aqui isso vira "sem pote".
 */
async function readPot(client: SupabaseClient, eventId: string): Promise<ClosingRead["pot"]> {
  const cooks = unwrap<{ id: string }[]>(
    await client.from("participants").select("id").eq("event_id", eventId).eq("role", "cook").eq("paid", true),
    "participants",
  );
  const n = cooks?.length ?? 0;
  return n < 2 ? null : splitPot(n);
}

/** Os três troféus sempre, com vencedor, patrocinador (só pago, pela RLS) e prêmio. */
async function readAwards(client: SupabaseClient, eventId: string, people: People): Promise<AwardRow[]> {
  const gameId = await battleId(client, eventId);
  const rows = gameId
    ? unwrap<AwardDbRow[]>(
        await client.from("awards").select("kind, winner_id, sponsor_id, prize_text").eq("game_id", gameId),
        "awards",
      ) ?? []
    : [];
  const sponsors = unwrap<{ id: string; name: string }[]>(
    await client.from("sponsors").select("id, name").eq("event_id", eventId),
    "sponsors",
  );
  const sponsorName = new Map((sponsors ?? []).map((s) => [s.id, s.name]));
  const byKind = new Map(rows.map((r) => [r.kind, r]));
  return AWARD_TITLES.map(([kind, title]) => {
    const r = byKind.get(kind);
    return {
      kind,
      title,
      winnerName: r?.winner_id ? people.get(r.winner_id)?.name ?? null : null,
      sponsorName: r?.sponsor_id ? sponsorName.get(r.sponsor_id) ?? null : null,
      prizeText: r?.prize_text ?? null,
    };
  });
}

/** Presente mais caro do leilão, com o que era e a foto (URL assinada). */
async function readTopGift(client: SupabaseClient, gameId: string, people: People): Promise<ClosingGift | null> {
  const rows = unwrap<{ number: number; price: number; buyer_id: string; opened_name: string | null; opened_photo_path: string | null }[]>(
    await client
      .from("auction_items")
      .select("number, price, buyer_id, opened_name, opened_photo_path")
      .eq("game_id", gameId)
      .eq("status", "sold")
      .order("price", { ascending: false })
      .order("number")
      .limit(1),
    "auction_items",
  );
  const top = rows?.[0];
  if (!top) return null;
  const urls = await signMediaUrls([top.opened_photo_path]);
  return {
    number: top.number,
    price: top.price,
    buyerName: people.get(top.buyer_id)?.name ?? "—",
    openedName: top.opened_name,
    photoUrl: top.opened_photo_path ? urls.get(top.opened_photo_path) ?? null : null,
  };
}

async function countResales(client: SupabaseClient, itemIds: readonly string[]): Promise<number> {
  if (itemIds.length === 0) return 0;
  const rows = unwrap<{ id: string }[]>(await client.from("resales").select("id").in("item_id", [...itemIds]), "resales");
  return rows?.length ?? 0;
}

const AFTER_AUCTION = new Set(["auction", "closed"]);

/**
 * Encerramento pela RLS. O pote sai em qualquer fase; leilão (contagem,
 * presente mais caro) a partir de `auction`; ranking de diversão, saldos e
 * troféus só em `closed` — antes disso o vencedor nem existe e o ranking
 * ainda está mudando.
 */
export async function readClosing(client: SupabaseClient, code: string): Promise<ClosingRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const empty: ClosingRead = {
    phase: ev.phase,
    counts: { sold: 0, resales: 0 },
    richest: null,
    poorest: null,
    topGift: null,
    awards: [],
    balances: [],
    pot: await readPot(client, ev.id),
  };
  const gameId = AFTER_AUCTION.has(ev.phase) ? await auctionGameId(client, ev.id) : null;
  if (!gameId) return empty;

  const [items, people] = await Promise.all([loadItems(client, gameId), loadPeople(client)]);
  const sold = items.filter((i) => i.status === "sold");
  const read: ClosingRead = {
    ...empty,
    counts: { sold: sold.length, resales: await countResales(client, items.map((i) => i.id)) },
    topGift: await readTopGift(client, gameId, people),
  };
  if (ev.phase !== "closed") return read;

  const ranking = unwrap<{ participant_id: string; name: string; balance: number }[]>(
    await client.rpc("balance_ranking", { p_event_id: ev.id }),
    "balance_ranking",
  ) ?? [];
  // D21: o organizador pode brincar, mas não entra no saldo final nem em mais rico/mais pobre.
  const balances = ranking
    .filter((r) => people.get(r.participant_id)?.role !== "admin")
    .map((r) => ({ participantId: r.participant_id, name: r.name, balance: r.balance }));
  const pick = (b: ClosingBalance | undefined) => (b ? { name: b.name, balance: b.balance } : null);
  return {
    ...read,
    balances,
    richest: pick(balances[0]),
    poorest: pick(balances[balances.length - 1]),
    awards: await readAwards(client, ev.id, people),
  };
}
