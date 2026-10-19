import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

export interface ResultRow {
  dishId: string;
  dishNumber: number | null;
  stage: string;
  rank: number | null;
  /** Nota média da classificatória (`results.score`), pra TV mostrar "4,62". */
  score: number | null;
}

export interface RevealRead {
  phase: string;
  revealStep: number;
  results: ResultRow[];
}

type Row = { dish_id: string; stage: string; rank: number | null; score: string | null };

/**
 * Durante uma revelação, o resultado só aparece a partir do 2º sub-passo
 * (reveal_step ≥ 1); o 0 é "suspense". Nas demais fases (final_voting,
 * final_betting, auction, closed) o que já foi revelado é público — os
 * finalistas, por exemplo, precisam aparecer na tela da final.
 */
function resultsVisible(phase: string, revealStep: number): boolean {
  if (phase === "qualif_revealed" || phase === "grand_reveal") return revealStep >= 1;
  return true;
}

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

  // O resultado só sai depois que o organizador avança o sub-passo de suspense
  // (reveal_step), senão a API entregaria o ranking no instante em que a fase
  // vira e estragaria a revelação pra todos.
  if (!resultsVisible(ev.phase, ev.revealStep)) {
    return { phase: ev.phase, revealStep: ev.revealStep, results: [] };
  }

  const results = unwrap<Row[]>(
    await client.from("results").select("dish_id, stage, rank, score").eq("game_id", gameId),
    "results",
  );
  const dishIds = [...new Set((results ?? []).map((r) => r.dish_id))];
  const dishNums = dishIds.length
    ? unwrap<{ id: string; tasting_number: number | null }[]>(
        await client.from("dishes").select("id, tasting_number").in("id", dishIds),
        "dishes",
      )
    : [];
  const numberByDish = new Map((dishNums ?? []).map((d) => [d.id, d.tasting_number]));

  return {
    phase: ev.phase,
    revealStep: ev.revealStep,
    results: (results ?? []).map((r) => ({
      dishId: r.dish_id,
      dishNumber: numberByDish.get(r.dish_id) ?? null,
      stage: r.stage,
      rank: r.rank,
      // `numeric` volta como string do Postgres; a TV usa o número.
      score: r.score === null ? null : Number(r.score),
    })),
  };
}
