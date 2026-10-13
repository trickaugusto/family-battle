import { payout } from "./odds";
import { pick, type Rng } from "./rng";
import type { RankedDish } from "./scoring";
import { compareIds, q4 } from "./stats";
import type { Credit } from "./types";
import { CONTROVERSIAL_MIN_DISHES } from "./markets";

export interface QualifWinners {
  leader: string;
  runnerUp: string;
  lantern: string;
  /** null com menos de 5 pratos (o mercado não abre). */
  controversial: string | null;
}

/**
 * Polêmico: entre as posições 3..n−1, o maior desvio-padrão das notas.
 * Empate sorteado entre os empatados, em ordem de dishId.
 */
function pickControversial(byRank: readonly RankedDish[], rng: Rng): string | null {
  if (byRank.length < CONTROVERSIAL_MIN_DISHES) return null;
  const middle = byRank.slice(2, -1);
  const best = Math.max(...middle.map((d) => q4(d.stdDev)));
  const tied = middle
    .filter((d) => q4(d.stdDev) === best)
    .map((d) => d.dishId)
    .sort(compareIds);
  return pick(tied, rng);
}

/**
 * Vencedores dos 4 mercados da classificatória. Exclusivos: nenhum prato
 * vence mais de um (o Polêmico só considera quem não é 1º, 2º nem último).
 */
export function qualifWinners(ranking: readonly RankedDish[], rng: Rng): QualifWinners {
  if (ranking.length < 3) throw new Error(`liquidação exige 3 pratos ou mais; há ${ranking.length}`);
  const byRank = [...ranking].sort((a, b) => a.rank - b.rank);
  const at = (i: number): string => (byRank[i] as RankedDish).dishId;
  return {
    leader: at(0),
    runnerUp: at(1),
    lantern: at(byRank.length - 1),
    controversial: pickControversial(byRank, rng),
  };
}

export interface BetInput {
  betId: string;
  participantId: string;
  optionId: string;
  stake: number;
  lockedOddBp: number;
}

export interface BetSettlement {
  settlements: { betId: string; payout: number }[];
  credits: Credit[];
}

/**
 * Liquida os bilhetes de um mercado: o vencedor recebe floor(stake × odd
 * travada) numa linha bet_win; o perdedor fica com payout 0 e sem crédito.
 */
export function settleBets(bets: readonly BetInput[], winningOptionId: string): BetSettlement {
  const settlements = bets.map((b) => ({
    betId: b.betId,
    payout: b.optionId === winningOptionId ? payout(b.stake, b.lockedOddBp) : 0,
  }));
  const credits: Credit[] = [];
  bets.forEach((b, i) => {
    const amount = settlements[i]?.payout ?? 0;
    if (amount > 0) credits.push({ participantId: b.participantId, amount, reason: "bet_win" });
  });
  return { settlements, credits };
}
