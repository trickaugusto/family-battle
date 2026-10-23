import "server-only";

import { randomInt } from "node:crypto";
import { sql } from "drizzle-orm";

import { bpFromNumeric } from "../../../game/odds";
import { ingredientHitCredits } from "../../../game/questionnaire";
import { createRng } from "../../../game/rng";
import { scoreQualif, type RankedDish } from "../../../game/scoring";
import { qualifWinners, settleBets, type BetInput } from "../../../game/settlement";
import { applyCoins } from "../../ledger";
import { withIdempotency } from "../../idempotency";
import type { Tx } from "../../db";
import { loadQualifDishes, loadRatings } from "./battle-inputs";
import { loadEventContext } from "./context";

async function writeResults(tx: Tx, battleId: string, ranking: readonly RankedDish[], seed: number): Promise<void> {
  for (const d of ranking) {
    await tx.execute(sql`
      insert into results (game_id, dish_id, stage, score, rank, tasty_avg, tiebreak_seed)
      values (${battleId}, ${d.dishId}, 'qualif', ${d.score.toFixed(4)}, ${d.rank}, ${d.tastyAvg.toFixed(4)}, ${seed})
    `);
  }
}

/** Bilhetes de um mercado, prontos pro `settleBets`. */
async function loadBets(tx: Tx, marketId: string): Promise<BetInput[]> {
  const rows = await tx.execute<{
    id: string;
    participant_id: string;
    option_id: string;
    stake: number;
    locked_odd: string;
  }>(sql`
    select id, participant_id, option_id, stake, locked_odd from bets where market_id = ${marketId}
  `);
  return rows.map((r) => ({
    betId: r.id,
    participantId: r.participant_id,
    optionId: r.option_id,
    stake: r.stake,
    lockedOddBp: bpFromNumeric(r.locked_odd),
  }));
}

/** optionId da opção cujo dishId é o vencedor do mercado. */
async function winningOptionId(tx: Tx, marketId: string, dishId: string): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(sql`
    select id from market_options where market_id = ${marketId} and dish_id = ${dishId}
  `);
  return rows[0]?.id ?? null;
}

async function settleMarket(tx: Tx, marketId: string, winnerDishId: string | null): Promise<void> {
  const bets = await loadBets(tx, marketId);
  const winOption = winnerDishId ? await winningOptionId(tx, marketId, winnerDishId) : null;
  const { settlements, credits } = settleBets(bets, winOption ?? "");
  for (const s of settlements) {
    await tx.execute(sql`update bets set payout = ${s.payout} where id = ${s.betId}`);
  }
  for (const c of credits) {
    await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
  }
  await tx.execute(sql`update markets set settled_at = now() where id = ${marketId}`);
}

/** kind do mercado → dishId vencedor, a partir dos vencedores calculados. */
function winnerFor(kind: string, winners: ReturnType<typeof qualifWinners>): string | null {
  switch (kind) {
    case "leader":
      return winners.leader;
    case "runner_up":
      return winners.runnerUp;
    case "lantern":
      return winners.lantern;
    case "controversial":
      return winners.controversial;
    default:
      return null;
  }
}

/**
 * Revelação da classificatória: pontua, ranqueia e liquida. Uma semente só
 * (gravada em `results.tiebreak_seed`) alimenta `scoreQualif` e depois
 * `qualifWinners`, nessa ordem. Liquida cada mercado ligado, paga os acertos
 * do ingrediente (uma linha por votante) e grava `results`.
 */
export async function applyQualifReveal(tx: Tx, eventId: string): Promise<void> {
  await withIdempotency(tx, `phase:${eventId}:qualif_revealed`, null, async () => {
    await qualifRevealEffect(tx, eventId);
    return { done: true };
  });
}

async function qualifRevealEffect(tx: Tx, eventId: string): Promise<void> {
  const { battleId, config } = await loadEventContext(tx, eventId);
  const dishes = await loadQualifDishes(tx, battleId);
  const ratings = await loadRatings(tx, battleId);

  const seed = randomInt(0, 2 ** 32);
  const rng = createRng(seed);
  const ranking = scoreQualif(dishes, ratings, rng);
  const winners = qualifWinners(ranking, rng);

  await writeResults(tx, battleId, ranking, seed);

  const markets = await tx.execute<{ id: string; kind: string }>(sql`
    select id, kind from markets where game_id = ${battleId} and stage = 'qualif'
  `);
  for (const m of markets) {
    await settleMarket(tx, m.id, winnerFor(m.kind, winners));
  }

  for (const c of ingredientHitCredits(dishes, ratings, config)) {
    await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
  }
}
