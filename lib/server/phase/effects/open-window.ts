import "server-only";

import { randomInt } from "node:crypto";
import { sql } from "drizzle-orm";

import { marketsToOpen, type MarketOptionSpec } from "../../../game/markets";
import { planBoosts, type BoostTarget } from "../../../game/boosts";
import { openingStake } from "../../../game/drift";
import { createRng, type Rng } from "../../../game/rng";
import type { Stage } from "../../../game/types";
import type { Tx } from "../../db";
import { loadEventContext } from "./context";

type DishRow = { id: string };

/** Pratos confirmados do jogo (ordem estável por id). */
async function confirmedDishIds(tx: Tx, battleId: string): Promise<string[]> {
  const rows = await tx.execute<DishRow>(sql`
    select id from dishes where game_id = ${battleId} and checkin = 'confirmed' order by id
  `);
  return rows.map((r) => r.id);
}

/** Os 2 finalistas (rank 1 e 2 em results/qualif), em ordem de rank. */
async function finalistDishIds(tx: Tx, battleId: string): Promise<string[]> {
  const rows = await tx.execute<DishRow>(sql`
    select dish_id as id from results
    where game_id = ${battleId} and stage = 'qualif' and rank in (1, 2)
    order by rank
  `);
  return rows.map((r) => r.id);
}

/** Grava um mercado e devolve o par (optionId, dishId) pra montar os alvos de turbinada. */
async function insertMarket(
  tx: Tx,
  battleId: string,
  stage: Stage,
  kind: string,
  options: readonly MarketOptionSpec[],
  rng: Rng,
): Promise<BoostTarget[]> {
  const market = await tx.execute<{ id: string }>(sql`
    insert into markets (game_id, stage, kind) values (${battleId}, ${stage}, ${kind}) returning id
  `);
  const marketId = market[0]!.id;
  const targets: BoostTarget[] = [];
  for (const opt of options) {
    const dishId = "dishId" in opt ? opt.dishId : null;
    const key = "key" in opt ? opt.key : null;
    const inserted = await tx.execute<{ id: string }>(sql`
      insert into market_options (market_id, dish_id, key, staked_total, real_staked)
      values (${marketId}, ${dishId}, ${key}, ${openingStake(rng)}, 0)
      returning id
    `);
    targets.push({ marketId, optionId: inserted[0]!.id });
  }
  return targets;
}

/**
 * Abre a janela de apostas da fase: cria `bet_windows`, os mercados ligados
 * (`marketsToOpen`), as opções com pote inicial sorteado de 6 a 14 (D19) e as turbinadas
 * pré-sorteadas (`planBoosts`, semente própria gravada em `boost_seed`). O
 * voto/questionário já foi fechado pela mudança de fase. Finalistas vêm de
 * `results` (a classificatória já foi revelada).
 */
export async function applyOpenWindow(
  tx: Tx,
  eventId: string,
  stage: Stage,
  nowMs: number,
): Promise<void> {
  const { battleId, config } = await loadEventContext(tx, eventId);
  const dishIds =
    stage === "qualif" ? await confirmedDishIds(tx, battleId) : await finalistDishIds(tx, battleId);
  if (stage === "final" && dishIds.length !== 2) {
    throw new Error(`final sem 2 finalistas em results: ${dishIds.length}`);
  }

  const durationMs = stage === "qualif" ? config.windows.qualifMs : config.windows.finalMs;
  const opensAt = new Date(nowMs).toISOString();
  const closesAt = new Date(nowMs + durationMs).toISOString();
  const boostSeed = randomInt(0, 2 ** 32);
  await tx.execute(sql`
    insert into bet_windows (game_id, stage, opens_at, closes_at, boost_seed)
    values (${battleId}, ${stage}, ${opensAt}, ${closesAt}, ${boostSeed})
  `);

  const specs = marketsToOpen(stage, dishIds, config);
  // Pote inicial desigual (D19), reproduzível pela semente da janela.
  const stakeRng = createRng((boostSeed ^ 0x5bd1e995) >>> 0);
  const targets: BoostTarget[] = [];
  for (const spec of specs) {
    targets.push(...(await insertMarket(tx, battleId, stage, spec.kind, spec.options, stakeRng)));
  }

  const boosts = planBoosts({ opensAtMs: nowMs, closesAtMs: nowMs + durationMs, targets }, createRng(boostSeed));
  for (const b of boosts) {
    await tx.execute(sql`
      insert into boosts (market_id, option_id, starts_at, ends_at)
      values (${b.marketId}, ${b.optionId}, ${new Date(b.startsAtMs).toISOString()}, ${new Date(b.endsAtMs).toISOString()})
    `);
  }
}
