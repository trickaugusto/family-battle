import "server-only";

import { sql } from "drizzle-orm";

import { computeAwards, type AwardsInput } from "../../game/awards";
import { isQuestionnaireComplete } from "../../game/questionnaire";
import { createRng } from "../../game/rng";
import { scoreQualif, type QualifDish, type RatingInput } from "../../game/scoring";
import type { Role } from "../../game/types";
import type { Tx } from "../db";
import { newSeed } from "../draw/seed";
import { loadQualifDishes, loadRatings } from "../phase/effects/battle-inputs";

/**
 * Média do questionário por prato. Reusa `scoreQualif` pra ser exatamente a
 * mesma conta da classificatória; a semente aqui é irrelevante, porque ela só
 * desempata o ranking e a média não depende dele.
 */
function withQuestionnaireMean(dishes: readonly QualifDish[], ratings: readonly RatingInput[]): AwardsInput["dishes"] {
  const means = new Map(scoreQualif(dishes, ratings, createRng(0)).map((d) => [d.dishId, d.questionnaireMean]));
  return dishes.map((d) => ({ ...d, questionnaireMean: means.get(d.dishId) ?? 1 }));
}

/** Quem avaliou todos os pratos confirmados menos o próprio. */
async function completeVoterIds(
  tx: Tx,
  battleId: string,
  participants: readonly { id: string; role: Role }[],
  dishes: readonly QualifDish[],
  ratings: readonly RatingInput[],
): Promise<Set<string>> {
  const dishIds = dishes.map((d) => d.dishId);
  if (dishIds.length === 0) return new Set();
  const owners = await tx.execute<{ dish_id: string; cook_id: string }>(sql`
    select ds.dish_id, ds.cook_id from dish_secrets ds
    join dishes d on d.id = ds.dish_id
    where d.game_id = ${battleId} and d.checkin = 'confirmed'
  `);
  const ownDish = new Map(owners.map((o) => [o.cook_id, o.dish_id]));
  const rated = new Map<string, string[]>();
  for (const r of ratings) rated.set(r.voterId, [...(rated.get(r.voterId) ?? []), r.dishId]);
  return new Set(
    participants
      .filter((p) => rated.has(p.id) && isQuestionnaireComplete(rated.get(p.id)!, dishIds, ownDish.get(p.id) ?? null))
      .map((p) => p.id),
  );
}

async function loadInput(tx: Tx, eventId: string, battleId: string): Promise<AwardsInput> {
  const participants = await tx.execute<{ id: string; role: Role }>(sql`
    select id, role from participants where event_id = ${eventId}
  `);
  const dishes = await loadQualifDishes(tx, battleId);
  const ratings = await loadRatings(tx, battleId);
  // Bilhetes já liquidados (payout gravado): o lucro só existe depois disso.
  const bets = await tx.execute<{ participant_id: string; stake: number; payout: number }>(sql`
    select b.participant_id, b.stake, b.payout from bets b
    join markets m on m.id = b.market_id
    where m.game_id = ${battleId} and b.payout is not null
  `);
  return {
    participants,
    ratings,
    dishes: withQuestionnaireMean(dishes, ratings),
    completeVoterIds: await completeVoterIds(tx, battleId, participants, dishes, ratings),
    bets: bets.map((b) => ({ participantId: b.participant_id, stake: b.stake, payout: b.payout })),
  };
}

/**
 * Troféus do encerramento: uma semente nova, uma chamada de `computeAwards`,
 * upsert por `(game_id, kind)` gravando **só** vencedor e semente — o
 * patrocinador e o prêmio configurados pelo organizador ficam como estão.
 * Quem chama garante a idempotência (chave própria em `applyClose`).
 */
export async function computeAndStoreAwards(tx: Tx, eventId: string): Promise<void> {
  const [battle] = await tx.execute<{ id: string }>(sql`
    select id from games where event_id = ${eventId} and type = 'battle'
  `);
  if (!battle) return;
  const seed = newSeed();
  const results = computeAwards(await loadInput(tx, eventId, battle.id), createRng(seed));
  for (const r of results) {
    await tx.execute(sql`
      insert into awards (game_id, kind, winner_id, tiebreak_seed)
      values (${battle.id}, ${r.kind}, ${r.winnerId}, ${seed})
      on conflict (game_id, kind)
      do update set winner_id = excluded.winner_id, tiebreak_seed = excluded.tiebreak_seed
    `);
  }
}
