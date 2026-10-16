import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { startBidRange, type StartBidRange } from "../../game/auction-bids";
import { parseGameConfig } from "../../game/config";
import { resolveEvent } from "./event";
import { auctionGameId, loadItems } from "./auction-common";
import { unwrap } from "./unwrap";

export interface GiftItem {
  itemId: string;
  number: number;
  startBid: number;
  status: string;
}

export interface GiftsSummary {
  count: number;
  min: number;
  max: number;
  avg: number;
  sum: number;
}

export interface GiftsRead {
  phase: string;
  range: StartBidRange;
  items: GiftItem[];
  summary: GiftsSummary;
}

function summarize(bids: number[]): GiftsSummary {
  if (bids.length === 0) return { count: 0, min: 0, max: 0, avg: 0, sum: 0 };
  const sum = bids.reduce((a, b) => a + b, 0);
  return { count: bids.length, min: Math.min(...bids), max: Math.max(...bids), avg: Math.round(sum / bids.length), sum };
}

/**
 * Presentes do leilão pro painel do organizador: lista com lance inicial,
 * faixa permitida (D12, a partir de `events.config`) e o resumo.
 */
export async function readGifts(client: SupabaseClient, code: string): Promise<GiftsRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await auctionGameId(client, ev.id);
  if (!gameId) return null;

  const cfg = unwrap<{ config: unknown }[]>(await client.from("events").select("config").eq("id", ev.id), "events");
  const range = startBidRange(parseGameConfig(cfg?.[0]?.config ?? {}));
  const items = await loadItems(client, gameId);

  return {
    phase: ev.phase,
    range,
    items: items.map((i) => ({ itemId: i.id, number: i.number, startBid: i.start_bid, status: i.status })),
    summary: summarize(items.map((i) => i.start_bid)),
  };
}
