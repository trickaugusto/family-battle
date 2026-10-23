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
  confirmed_dishes: number;
  unconfirmed_dishes: number;
  qualif_expected: number;
  qualif_completed: number;
  final_expected: number;
  final_voted: number;
  bet_window_closes_at_ms: number | null;
  auction_total: number;
  auction_queued: number;
  dishes_numbered: boolean;
};

/** Stage da janela de apostas conforme a fase atual (null fora das fases de aposta/revelação). */
function windowStage(phase: Phase): "qualif" | "final" | null {
  if (phase === "qualif_betting" || phase === "qualif_revealed") return "qualif";
  if (phase === "final_betting" || phase === "grand_reveal") return "final";
  return null;
}

/**
 * Lê do banco todos os campos do PhaseSnapshot. Universo de votantes: admin
 * nunca entra. "Completou o questionário" = avaliou todos os pratos
 * confirmados menos o próprio (o cozinheiro do prato, via dish_secrets). Os
 * finalistas (rank 1 e 2 em results/qualif) saem do universo do voto da final.
 *
 * `cooks_without_draw`: cozinheiro ativo sem um sorteio ativo (não descartado)
 * de sobremesa OU de ingrediente.
 */
export async function loadSnapshot(tx: Tx, eventId: string, nowMs: number): Promise<PhaseSnapshot> {
  const stage = windowStage((await currentPhase(tx, eventId)) ?? "setup");
  const rows = await tx.execute<Counts>(sql`
    with battle as (
      select id from games where event_id = ${eventId} and type = 'battle'
    ),
    auction as (
      select id from games where event_id = ${eventId} and type = 'auction'
    ),
    cooks as (
      select id, paid from participants
      where event_id = ${eventId} and role = 'cook' and cook_status = 'active'
    ),
    confirmed as (
      select id from dishes where game_id = (select id from battle) and checkin = 'confirmed'
    ),
    voters as (
      select id from participants where event_id = ${eventId} and role <> 'admin'
    ),
    finalists as (
      select ds.cook_id from results r
      join dish_secrets ds on ds.dish_id = r.dish_id
      where r.game_id = (select id from battle) and r.stage = 'qualif' and r.rank in (1, 2)
    ),
    rated as (
      -- Por votante: quantos pratos confirmados ele avaliou e se há prato dele.
      select
        v.id as voter_id,
        (select count(*) from ratings rr
           where rr.voter_id = v.id and rr.dish_id in (select id from confirmed)) as rated_count,
        exists (
          select 1 from dish_secrets ds
          where ds.cook_id = v.id and ds.dish_id in (select id from confirmed)
        ) as owns_dish
      from voters v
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
      )) as cooks_without_draw,
      (select count(*)::int from confirmed) as confirmed_dishes,
      (select count(*)::int from dishes
        where game_id = (select id from battle) and checkin = 'pending') as unconfirmed_dishes,
      (select count(*)::int from voters) as qualif_expected,
      (select count(*)::int from rated
        where rated_count >= ((select count(*) from confirmed) - (case when owns_dish then 1 else 0 end))
          and (select count(*) from confirmed) > 0) as qualif_completed,
      (select count(*)::int from voters where id not in (select cook_id from finalists)) as final_expected,
      (select count(distinct voter_id)::int from final_votes
        where game_id = (select id from battle)) as final_voted,
      (select (extract(epoch from closes_at) * 1000)::bigint from bet_windows
        where game_id = (select id from battle) and stage = ${stage}) as bet_window_closes_at_ms,
      (select count(*)::int from auction_items
        where game_id = (select id from auction)) as auction_total,
      (select count(*)::int from auction_items
        where game_id = (select id from auction) and status in ('queued', 'on_block')) as auction_queued,
      exists (select 1 from games where id = (select id from battle) and tasting_seed is not null) as dishes_numbered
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
    confirmedDishes: c.confirmed_dishes,
    unconfirmedDishes: c.unconfirmed_dishes,
    qualifVoters: { expected: c.qualif_expected, completed: c.qualif_completed },
    finalVoters: { expected: c.final_expected, voted: c.final_voted },
    betWindowClosesAtMs: c.bet_window_closes_at_ms === null ? null : Number(c.bet_window_closes_at_ms),
    auctionItems: { total: c.auction_total, queued: c.auction_queued },
    dishesNumbered: c.dishes_numbered,
  };
}

/** Fase atual do evento (pra escolher o stage da janela antes da query principal). */
async function currentPhase(tx: Tx, eventId: string): Promise<Phase | null> {
  const rows = await tx.execute<{ phase: Phase }>(sql`select phase from events where id = ${eventId}`);
  return rows[0]?.phase ?? null;
}
