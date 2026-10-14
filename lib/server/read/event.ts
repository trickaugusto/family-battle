import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface EventRef {
  id: string;
  code: string;
  phase: string;
  revealStep: number;
}

type PublicRow = { id: string; code: string; phase: string };

/**
 * Resolve o evento pelo código (função pública `event_public`) e lê o
 * `reveal_step` via RLS (o leitor precisa de device vinculado ao evento).
 * Base de todas as leituras do dia.
 */
export async function resolveEvent(client: SupabaseClient, code: string): Promise<EventRef | null> {
  const pub = (await client.rpc("event_public", { p_code: code })).data as PublicRow[] | null;
  const ev = pub?.[0];
  if (!ev) return null;
  const detail = (await client.from("events").select("reveal_step").eq("id", ev.id)).data as
    | { reveal_step: number }[]
    | null;
  return { id: ev.id, code: ev.code, phase: ev.phase, revealStep: detail?.[0]?.reveal_step ?? 0 };
}

/** game_id do jogo de batalha do evento (via RLS). */
export async function battleId(client: SupabaseClient, eventId: string): Promise<string | null> {
  const rows = (await client.from("games").select("id").eq("event_id", eventId).eq("type", "battle")).data as
    | { id: string }[]
    | null;
  return rows?.[0]?.id ?? null;
}
