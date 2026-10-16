import "server-only";

import { sql } from "drizzle-orm";

import { isQuestionnaireComplete } from "../../game/questionnaire";
import { withTx, type Tx } from "../db";
import { withIdempotency } from "../idempotency";
import { applyCoins } from "../ledger";
import { loadEventContext } from "../phase/effects/context";

export type SaveRatingResult =
  | { ok: true; complete: boolean }
  | { ok: false; reason: "forbidden" | "wrong_phase" | "own_dish" | "not_found" | "admin_cannot_rate" };

export interface SaveRatingInput {
  authUid: string;
  dishId: string;
  tasty: number;
  looks: number;
  creative: number;
  faithful: number;
  ingredientGuess: number;
}

type Bound = { participant_id: string; role: string; phase: string; event_id: string };

async function resolve(tx: Tx, authUid: string): Promise<Bound | null> {
  const rows = await tx.execute<Bound>(sql`
    select p.id as participant_id, p.role, e.phase, e.id as event_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    where d.auth_uid = ${authUid}
    for update of p
  `);
  return rows[0] ?? null;
}

/** O prato pertence ao jogo? Quem é o cozinheiro dele? */
async function dishCook(tx: Tx, battleId: string, dishId: string): Promise<string | null | undefined> {
  const rows = await tx.execute<{ cook_id: string | null }>(sql`
    select ds.cook_id
    from dishes d
    left join dish_secrets ds on ds.dish_id = d.id
    where d.id = ${dishId} and d.game_id = ${battleId}
  `);
  if (rows.length === 0) return undefined; // prato não é do jogo
  return rows[0]!.cook_id;
}

/** Ids dos pratos confirmados do jogo. */
async function confirmedDishIds(tx: Tx, battleId: string): Promise<string[]> {
  const rows = await tx.execute<{ id: string }>(sql`
    select id from dishes where game_id = ${battleId} and checkin = 'confirmed'
  `);
  return rows.map((r) => r.id);
}

/** Ids dos pratos que o votante já avaliou. */
async function ratedDishIds(tx: Tx, battleId: string, voterId: string): Promise<string[]> {
  const rows = await tx.execute<{ dish_id: string }>(sql`
    select dish_id from ratings where game_id = ${battleId} and voter_id = ${voterId}
  `);
  return rows.map((r) => r.dish_id);
}

/**
 * Salva (ou corrige) a nota de um prato na degustação. Upsert por
 * `unique(voter_id, dish_id)`, então dá pra ajustar enquanto o questionário
 * está aberto. O +20 (`vote`) cai uma vez, quando o votante completa todos os
 * pratos menos o próprio (`isQuestionnaireComplete`), protegido por idempotência.
 */
export function saveRating(input: SaveRatingInput): Promise<SaveRatingResult> {
  return withTx(async (tx): Promise<SaveRatingResult> => {
    const bound = await resolve(tx, input.authUid);
    if (!bound) return { ok: false, reason: "forbidden" };
    if (bound.role === "admin") return { ok: false, reason: "admin_cannot_rate" };
    if (bound.phase !== "tasting") return { ok: false, reason: "wrong_phase" };

    const { battleId, config } = await loadEventContext(tx, bound.event_id);
    const cookId = await dishCook(tx, battleId, input.dishId);
    if (cookId === undefined) return { ok: false, reason: "not_found" };
    if (cookId === bound.participant_id) return { ok: false, reason: "own_dish" };

    await tx.execute(sql`
      insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
      values (${battleId}, ${bound.participant_id}, ${input.dishId},
              ${input.tasty}, ${input.looks}, ${input.creative}, ${input.faithful}, ${input.ingredientGuess})
      on conflict (voter_id, dish_id) do update set
        tasty = excluded.tasty, looks = excluded.looks, creative = excluded.creative,
        faithful = excluded.faithful, ingredient_guess = excluded.ingredient_guess
    `);

    const [confirmed, rated, ownDish] = await Promise.all([
      confirmedDishIds(tx, battleId),
      ratedDishIds(tx, battleId, bound.participant_id),
      ownDishId(tx, battleId, bound.participant_id),
    ]);
    const complete = isQuestionnaireComplete(rated, confirmed, ownDish);
    if (complete) {
      await withIdempotency(tx, `vote:${battleId}:${bound.participant_id}`, bound.participant_id, async () => {
        await applyCoins(tx, {
          participantId: bound.participant_id,
          amount: config.coins.vote,
          reason: "vote",
        });
        return { credited: true };
      });
    }
    return { ok: true, complete };
  });
}

/** Prato confirmado do próprio votante (null se ele não cozinha ou saiu). */
async function ownDishId(tx: Tx, battleId: string, participantId: string): Promise<string | null> {
  const rows = await tx.execute<{ dish_id: string }>(sql`
    select d.id as dish_id
    from dishes d
    join dish_secrets ds on ds.dish_id = d.id
    where d.game_id = ${battleId} and d.checkin = 'confirmed' and ds.cook_id = ${participantId}
  `);
  return rows[0]?.dish_id ?? null;
}
