import "server-only";

import { sql } from "drizzle-orm";

import { withTx, type Tx } from "../db";

export type SaveFinalVoteResult =
  | { ok: true }
  | {
      ok: false;
      reason: "forbidden" | "wrong_phase" | "finalist_cannot_vote" | "not_finalist" | "admin_cannot_vote";
    };

type Bound = { participant_id: string; role: string; phase: string; battle_id: string };

async function resolve(tx: Tx, authUid: string): Promise<Bound | null> {
  const rows = await tx.execute<Bound>(sql`
    select p.id as participant_id, p.role, e.phase,
           (select g.id from games g where g.event_id = e.id and g.type = 'battle') as battle_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    where d.auth_uid = ${authUid}
    for update of p
  `);
  return rows[0] ?? null;
}

/** O participante é cozinheiro de um dos finalistas (rank 1/2)? */
async function isFinalist(tx: Tx, battleId: string, participantId: string): Promise<boolean> {
  const rows = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from results r
    join dish_secrets ds on ds.dish_id = r.dish_id
    where r.game_id = ${battleId} and r.stage = 'qualif' and r.rank in (1, 2) and ds.cook_id = ${participantId}
  `);
  return (rows[0]?.n ?? 0) > 0;
}

/** O prato é um dos 2 finalistas? */
async function isFinalistDish(tx: Tx, battleId: string, dishId: string): Promise<boolean> {
  const rows = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from results
    where game_id = ${battleId} and stage = 'qualif' and rank in (1, 2) and dish_id = ${dishId}
  `);
  return (rows[0]?.n ?? 0) > 0;
}

/**
 * Voto direto da final entre os 2 finalistas (fase `final_voting`). Finalistas
 * não votam. Upsert por `unique(game_id, voter_id)`, então dá pra trocar o
 * voto enquanto o voto está aberto.
 */
export function saveFinalVote(input: { authUid: string; dishId: string }): Promise<SaveFinalVoteResult> {
  return withTx(async (tx): Promise<SaveFinalVoteResult> => {
    const bound = await resolve(tx, input.authUid);
    if (!bound) return { ok: false, reason: "forbidden" };
    if (bound.role === "admin") return { ok: false, reason: "admin_cannot_vote" };
    if (bound.phase !== "final_voting") return { ok: false, reason: "wrong_phase" };
    if (await isFinalist(tx, bound.battle_id, bound.participant_id)) {
      return { ok: false, reason: "finalist_cannot_vote" };
    }
    if (!(await isFinalistDish(tx, bound.battle_id, input.dishId))) {
      return { ok: false, reason: "not_finalist" };
    }

    await tx.execute(sql`
      insert into final_votes (game_id, voter_id, dish_id)
      values (${bound.battle_id}, ${bound.participant_id}, ${input.dishId})
      on conflict (game_id, voter_id) do update set dish_id = excluded.dish_id
    `);
    return { ok: true };
  });
}
