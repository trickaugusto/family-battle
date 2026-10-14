import "server-only";

import { sql } from "drizzle-orm";

import type { PhaseSnapshot } from "../../game/phases";
import type { Phase } from "../../game/types";
import type { Tx } from "../db";

type Counts = {
  phase: Phase;
  paid_cooks: number;
  unpaid_cooks: number;
  dessert_pool: number;
  ingredient_pool: number;
  cooks_without_draw: number;
};

/**
 * Lê do banco os campos do PhaseSnapshot necessários no pré-evento. Os campos
 * de votação e janela ficam zerados/nulos — o Plano 5 os preenche.
 *
 * `cooks_without_draw`: cozinheiro ativo sem um sorteio ativo (não descartado)
 * de sobremesa OU de ingrediente.
 */
export async function loadSnapshot(tx: Tx, eventId: string, nowMs: number): Promise<PhaseSnapshot> {
  const rows = await tx.execute<Counts>(sql`
    with battle as (
      select id from games where event_id = ${eventId} and type = 'battle'
    ),
    cooks as (
      select id, paid from participants
      where event_id = ${eventId} and role = 'cook' and cook_status = 'active'
    )
    select
      (select phase from events where id = ${eventId}) as phase,
      (select count(*)::int from cooks where paid) as paid_cooks,
      (select count(*)::int from cooks where not paid) as unpaid_cooks,
      (select count(*)::int from desserts
        where game_id = (select id from battle) and status = 'available') as dessert_pool,
      (select count(*)::int from ingredients
        where game_id = (select id from battle) and status = 'available') as ingredient_pool,
      (select count(*)::int from cooks c where not (
         exists (select 1 from draws d
           where d.participant_id = c.id and d.kind = 'dessert' and d.discarded_at is null)
         and exists (select 1 from draws d
           where d.participant_id = c.id and d.kind = 'ingredient' and d.discarded_at is null)
      )) as cooks_without_draw
  `);
  const c = rows[0]!;
  return {
    phase: c.phase,
    nowMs,
    paidCooks: c.paid_cooks,
    unpaidCooks: c.unpaid_cooks,
    dessertPool: c.dessert_pool,
    ingredientPool: c.ingredient_pool,
    cooksWithoutDraw: c.cooks_without_draw,
    confirmedDishes: 0,
    unconfirmedDishes: 0,
    qualifVoters: { expected: 0, completed: 0 },
    finalVoters: { expected: 0, voted: 0 },
    betWindowClosesAtMs: null,
  };
}
