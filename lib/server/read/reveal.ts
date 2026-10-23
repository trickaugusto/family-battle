import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";

import { withTx } from "../db";
import { signMediaUrls } from "../media/sign";
import { loadPeople } from "./auction-common";
import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

export interface ResultRow {
  dishId: string;
  dishNumber: number | null;
  stage: string;
  rank: number | null;
  /** Nota média da classificatória (`results.score`), pra TV mostrar "4,62". */
  score: number | null;
  /**
   * Votos do duelo da final, agregados por prato. Null fora da final. A
   * contagem vem da conexão de service (não da RLS, que esconde voto
   * individual — e a TV não lê `final_votes`), igual `readVotes`.
   */
  votes: number | null;
  /**
   * Nome do cozinheiro e sobremesa do prato. `dish_secrets` só fica legível a
   * partir de `grand_reveal` (policy `read_secrets`), então ambos saem nulos
   * antes disso — a TV mostra "quem fez cada prato" só na grande revelação.
   */
  authorName: string | null;
  dessert: string | null;
  /** Foto da sobremesa (URL assinada), se o cozinheiro subiu. */
  photoUrl: string | null;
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
 * Contagem de votos do duelo da final por prato, pela conexão de service (sem
 * RLS): a policy `read_own` de `final_votes` só mostra o próprio voto e a TV
 * não lê a tabela, então a agregação precisa rodar no servidor. Devolve um
 * mapa dish_id → votos; só é chamada quando há linha de `final` a revelar.
 */
async function finalVotesByDish(gameId: string): Promise<Map<string, number>> {
  return withTx(async (tx) => {
    const rows = await tx.execute<{ dish_id: string; votes: number }>(sql`
      select dish_id, count(*)::int as votes
      from final_votes where game_id = ${gameId}
      group by dish_id
    `);
    return new Map(rows.map((r) => [r.dish_id, r.votes]));
  });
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
  const dishRows = dishIds.length
    ? unwrap<{ id: string; tasting_number: number | null; dessert_name: string | null; photo_path: string | null }[]>(
        await client.from("dishes").select("id, tasting_number, dessert_name, photo_path").in("id", dishIds),
        "dishes",
      )
    : [];
  const numberByDish = new Map((dishRows ?? []).map((d) => [d.id, d.tasting_number]));
  const dessertByDish = new Map((dishRows ?? []).map((d) => [d.id, d.dessert_name]));
  const photoUrls = await signMediaUrls((dishRows ?? []).map((d) => d.photo_path));
  const photoByDish = new Map((dishRows ?? []).map((d) => [d.id, d.photo_path ? photoUrls.get(d.photo_path) ?? null : null]));

  // Votos só existem no duelo da final; evita round-trip fora dela.
  const hasFinal = (results ?? []).some((r) => r.stage === "final");
  const votesByDish = hasFinal ? await finalVotesByDish(gameId) : new Map<string, number>();

  // Autor: `dish_secrets` só é legível a partir de grand_reveal (RLS). Antes
  // disso a leitura devolve vazio e authorName fica null, sem round-trip ao
  // roster.
  const secrets = dishIds.length
    ? unwrap<{ dish_id: string; cook_id: string }[]>(
        await client.from("dish_secrets").select("dish_id, cook_id").in("dish_id", dishIds),
        "dish_secrets",
      )
    : [];
  const cookByDish = new Map((secrets ?? []).map((s) => [s.dish_id, s.cook_id]));
  const people = (secrets ?? []).length ? await loadPeople(client) : new Map<string, { name: string; role: string }>();

  return {
    phase: ev.phase,
    revealStep: ev.revealStep,
    results: (results ?? []).map((r) => {
      const cookId = cookByDish.get(r.dish_id);
      return {
        dishId: r.dish_id,
        dishNumber: numberByDish.get(r.dish_id) ?? null,
        stage: r.stage,
        rank: r.rank,
        // `numeric` volta como string do Postgres; a TV usa o número.
        score: r.score === null ? null : Number(r.score),
        votes: r.stage === "final" ? votesByDish.get(r.dish_id) ?? 0 : null,
        authorName: cookId ? people.get(cookId)?.name ?? null : null,
        dessert: dessertByDish.get(r.dish_id) ?? null,
        photoUrl: photoByDish.get(r.dish_id) ?? null,
      };
    }),
  };
}
