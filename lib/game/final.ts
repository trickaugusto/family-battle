import type { MarginKey } from "./markets";
import type { Credit } from "./types";

export interface Finalist {
  dishId: string;
  qualifRank: number;
}

export interface FinalResult {
  winnerDishId: string;
  loserDishId: string;
  winnerVotes: number;
  loserVotes: number;
  margin: MarginKey;
}

/** "Apertada" = diferença de até 2 votos; mais que isso é "lavada". */
export const TIGHT_MAX_DIFF = 2;

/**
 * Resolve o duelo: mais votos vence; empate vai pra melhor posição na
 * classificatória. `votes` é a lista de dish_id votados.
 */
export function resolveFinal(input: {
  finalists: readonly [Finalist, Finalist];
  votes: readonly string[];
}): FinalResult {
  const [x, y] = input.finalists;
  let xVotes = 0;
  let yVotes = 0;
  for (const v of input.votes) {
    if (v === x.dishId) xVotes++;
    else if (v === y.dishId) yVotes++;
    else throw new Error(`voto da final em prato que não é finalista: ${v}`);
  }
  const xWins = xVotes > yVotes || (xVotes === yVotes && x.qualifRank < y.qualifRank);
  const [winner, loser] = xWins ? [x, y] : [y, x];
  const [winnerVotes, loserVotes] = xWins ? [xVotes, yVotes] : [yVotes, xVotes];
  return {
    winnerDishId: winner.dishId,
    loserDishId: loser.dishId,
    winnerVotes,
    loserVotes,
    margin: winnerVotes - loserVotes <= TIGHT_MAX_DIFF ? "tight" : "blowout",
  };
}

/**
 * Comissão de torcida: cada finalista recebe 10% do apostado de verdade
 * (sem a semente) na opção dele no duelo, ganhando ou perdendo.
 */
export function duelCommissions(
  finalists: readonly { cookId: string; realStaked: number }[],
): Credit[] {
  const credits: Credit[] = [];
  for (const f of finalists) {
    if (!Number.isInteger(f.realStaked) || f.realStaked < 0) {
      throw new RangeError(`real_staked inválido: ${f.realStaked}`);
    }
    const amount = Math.floor((f.realStaked * 10) / 100);
    if (amount > 0) credits.push({ participantId: f.cookId, amount, reason: "commission" });
  }
  return credits;
}
