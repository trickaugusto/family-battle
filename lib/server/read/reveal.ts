import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { battleId, resolveEvent } from "./event";

export interface ResultRow {
  dishId: string;
  dishNumber: number | null;
  stage: string;
  rank: number | null;
}

export interface RevealRead {
  phase: string;
  revealStep: number;
  results: ResultRow[];
}

type Row = { dish_id: string; stage: string; rank: number | null; tasting_number: number | null };

/**
 * Estado das revelações: fase, sub-passo de suspense e os `results` já
 * liberados (RLS libera `results` no evento; eles só existem depois da
 * revelação). O cliente dos participantes monta a cena a partir disso.
 */
export async function readReveal(client: SupabaseClient, code: string): Promise<RevealRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await battleId(client, ev.id);
  if (!gameId) return null;

  const results = (await client
    .from("results")
    .select("dish_id, stage, rank, dishes(tasting_number)")
    .eq("game_id", gameId)).data as (Row & { dishes: { tasting_number: number | null } | null })[] | null;

  return {
    phase: ev.phase,
    revealStep: ev.revealStep,
    results: (results ?? []).map((r) => ({
      dishId: r.dish_id,
      dishNumber: r.dishes?.tasting_number ?? null,
      stage: r.stage,
      rank: r.rank,
    })),
  };
}
