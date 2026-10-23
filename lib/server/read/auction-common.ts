import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { unwrap } from "./unwrap";

/** Peças compartilhadas pelas leituras do leilão, da vitrine e dos presentes (RLS). */

export type ItemRow = {
  id: string;
  number: number;
  queue_pos: number;
  start_bid: number;
  status: string;
  pass_count: number;
  buyer_id: string | null;
  owner_id: string | null;
  price: number | null;
  opened_name: string | null;
  listed_price: number | null;
  sold_at: string | null;
  passed_at: string | null;
  opened_photo_path: string | null;
};

const ITEM_COLUMNS =
  "id, number, queue_pos, start_bid, status, pass_count, buyer_id, owner_id, price, opened_name, listed_price, sold_at, passed_at, opened_photo_path";

/** game_id do jogo de leilão do evento. */
export async function auctionGameId(client: SupabaseClient, eventId: string): Promise<string | null> {
  const rows = unwrap<{ id: string }[]>(
    await client.from("games").select("id").eq("event_id", eventId).eq("type", "auction"),
    "games",
  );
  return rows?.[0]?.id ?? null;
}

export async function loadItems(client: SupabaseClient, gameId: string): Promise<ItemRow[]> {
  const rows = unwrap<ItemRow[]>(
    await client.from("auction_items").select(ITEM_COLUMNS).eq("game_id", gameId).order("number"),
    "auction_items",
  );
  return rows ?? [];
}

type PersonRow = { id: string; role: string; members: { name: string } | null };

/** Nome e papel de cada participante do evento (participants + members, RLS). */
export async function loadPeople(client: SupabaseClient): Promise<Map<string, { name: string; role: string }>> {
  const rows = unwrap<PersonRow[]>(
    await client.from("participants").select("id, role, members(name)"),
    "participants",
  );
  return new Map((rows ?? []).map((p) => [p.id, { name: p.members?.name ?? "—", role: p.role }]));
}

/** Participante do próprio aparelho: a carteira (RLS `read_own`) só devolve a minha. */
export async function myParticipantId(client: SupabaseClient): Promise<string | null> {
  const rows = unwrap<{ participant_id: string }[]>(await client.from("wallets").select("participant_id"), "wallets");
  return rows?.[0]?.participant_id ?? null;
}
