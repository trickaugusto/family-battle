import "server-only";

import { sql } from "drizzle-orm";

import { duelCommissions, resolveFinal, type Finalist } from "../../../game/final";
import { bpFromNumeric } from "../../../game/odds";
import { settleBets, type BetInput } from "../../../game/settlement";
import { applyCoins } from "../../ledger";
import { withIdempotency } from "../../idempotency";
import type { Tx } from "../../db";
import { loadEventContext } from "./context";

interface FinalistRow {
  dishId: string;
  qualifRank: number;
  cookId: string;
}

/** Os 2 finalistas (rank 1/2) com o cozinheiro de cada. */
async function loadFinalists(tx: Tx, battleId: string): Promise<FinalistRow[]> {
  const rows = await tx.execute<{ dish_id: string; rank: number; cook_id: string }>(sql`
    select r.dish_id, r.rank, ds.cook_id
    from results r
    join dish_secrets ds on ds.dish_id = r.dish_id
    where r.game_id = ${battleId} and r.stage = 'qualif' and r.rank in (1, 2)
    order by r.rank
  `);
  return rows.map((r) => ({ dishId: r.dish_id, qualifRank: r.rank, cookId: r.cook_id }));
}

/** dishId do 3º lugar da classificatória (pode faltar com só 2 pratos). */
async function thirdPlaceCook(tx: Tx, battleId: string): Promise<string | null> {
  const rows = await tx.execute<{ cook_id: string }>(sql`
    select ds.cook_id from results r
    join dish_secrets ds on ds.dish_id = r.dish_id
    where r.game_id = ${battleId} and r.stage = 'qualif' and r.rank = 3
  `);
  return rows[0]?.cook_id ?? null;
}

async function loadVotes(tx: Tx, battleId: string): Promise<string[]> {
  const rows = await tx.execute<{ dish_id: string }>(sql`
    select dish_id from final_votes where game_id = ${battleId}
  `);
  return rows.map((r) => r.dish_id);
}

async function loadBets(tx: Tx, marketId: string): Promise<BetInput[]> {
  const rows = await tx.execute<{
    id: string;
    participant_id: string;
    option_id: string;
    stake: number;
    locked_odd: string;
  }>(sql`select id, participant_id, option_id, stake, locked_odd from bets where market_id = ${marketId}`);
  return rows.map((r) => ({
    betId: r.id,
    participantId: r.participant_id,
    optionId: r.option_id,
    stake: r.stake,
    lockedOddBp: bpFromNumeric(r.locked_odd),
  }));
}

async function settleMarket(tx: Tx, marketId: string, winningOptionId: string | null): Promise<void> {
  const bets = await loadBets(tx, marketId);
  const { settlements, credits } = settleBets(bets, winningOptionId ?? "");
  for (const s of settlements) await tx.execute(sql`update bets set payout = ${s.payout} where id = ${s.betId}`);
  for (const c of credits) {
    await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
  }
  await tx.execute(sql`update markets set settled_at = now() where id = ${marketId}`);
}

async function optionByDish(tx: Tx, marketId: string, dishId: string): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(sql`
    select id from market_options where market_id = ${marketId} and dish_id = ${dishId}
  `);
  return rows[0]?.id ?? null;
}

async function optionByKey(tx: Tx, marketId: string, key: string): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(sql`
    select id from market_options where market_id = ${marketId} and key = ${key}
  `);
  return rows[0]?.id ?? null;
}

async function duelRealStaked(tx: Tx, marketId: string, dishId: string): Promise<number> {
  const rows = await tx.execute<{ real_staked: number }>(sql`
    select real_staked from market_options where market_id = ${marketId} and dish_id = ${dishId}
  `);
  return rows[0]?.real_staked ?? 0;
}

/**
 * Grande revelação: resolve o duelo (`resolveFinal`, desempate por `qualifRank`),
 * liquida duel e margin, paga a comissão de torcida (10% do apostado de
 * verdade em cada finalista), credita o pódio (+500/+300/+150: 1º/2º da final e
 * 3º da classificatória) e grava `results` da final. `dish_secrets` passa a ser
 * legível por RLS a partir desta fase.
 */
export async function applyGrandReveal(tx: Tx, eventId: string): Promise<void> {
  await withIdempotency(tx, `phase:${eventId}:grand_reveal`, null, async () => {
    await grandRevealEffect(tx, eventId);
    return { done: true };
  });
}

async function grandRevealEffect(tx: Tx, eventId: string): Promise<void> {
  const { battleId, config } = await loadEventContext(tx, eventId);
  const finalists = await loadFinalists(tx, battleId);
  if (finalists.length !== 2) throw new Error(`grand_reveal sem 2 finalistas: ${finalists.length}`);

  const votes = await loadVotes(tx, battleId);
  const pair: readonly [Finalist, Finalist] = [
    { dishId: finalists[0]!.dishId, qualifRank: finalists[0]!.qualifRank },
    { dishId: finalists[1]!.dishId, qualifRank: finalists[1]!.qualifRank },
  ];
  const final = resolveFinal({ finalists: pair, votes });

  // Mercados da final.
  const markets = await tx.execute<{ id: string; kind: string }>(sql`
    select id, kind from markets where game_id = ${battleId} and stage = 'final'
  `);
  for (const m of markets) {
    if (m.kind === "duel") {
      await settleMarket(tx, m.id, await optionByDish(tx, m.id, final.winnerDishId));
    } else if (m.kind === "margin") {
      await settleMarket(tx, m.id, await optionByKey(tx, m.id, final.margin));
    }
  }

  // Comissão de torcida: 10% do real_staked de cada finalista no duelo.
  const duel = markets.find((m) => m.kind === "duel");
  if (duel) {
    const commissions = duelCommissions(
      await Promise.all(
        finalists.map(async (f) => ({ cookId: f.cookId, realStaked: await duelRealStaked(tx, duel.id, f.dishId) })),
      ),
    );
    for (const c of commissions) {
      await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
    }
  }

  // Pódio: 1º/2º da final, 3º da classificatória. O 1º e o 2º recebem sempre;
  // o 3º só quando existe (o prêmio do campeão não pode depender do 3º lugar).
  const winnerCook = finalists.find((f) => f.dishId === final.winnerDishId)!.cookId;
  const loserCook = finalists.find((f) => f.dishId === final.loserDishId)!.cookId;
  const third = await thirdPlaceCook(tx, battleId);
  const [firstCoins, secondCoins, thirdCoins] = config.coins.podium;
  await applyCoins(tx, { participantId: winnerCook, amount: firstCoins, reason: "podium" });
  await applyCoins(tx, { participantId: loserCook, amount: secondCoins, reason: "podium" });
  if (third) {
    await applyCoins(tx, { participantId: third, amount: thirdCoins, reason: "podium" });
  }

  // results da final: rank 1 = vencedor, rank 2 = perdedor.
  await tx.execute(sql`
    insert into results (game_id, dish_id, stage, rank) values (${battleId}, ${final.winnerDishId}, 'final', 1)
  `);
  await tx.execute(sql`
    insert into results (game_id, dish_id, stage, rank) values (${battleId}, ${final.loserDishId}, 'final', 2)
  `);
}
