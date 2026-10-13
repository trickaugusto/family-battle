import { pick, type Rng } from "./rng";
import { voterScore, type QualifDish, type RatingInput } from "./scoring";
import { compareIds, mean, q4 } from "./stats";
import type { Role } from "./types";

export type AwardKind = "best_palate" | "best_bettor" | "fair_judge";

export interface AwardsInput {
  participants: readonly { id: string; role: Role }[];
  ratings: readonly RatingInput[];
  dishes: readonly (QualifDish & { questionnaireMean: number })[];
  /** Quem respondeu o questionário inteiro. */
  completeVoterIds: ReadonlySet<string>;
  /** Bilhetes da batalha já liquidados. */
  bets: readonly { participantId: string; stake: number; payout: number }[];
}

export interface AwardResult {
  kind: AwardKind;
  winnerId: string | null;
}

/**
 * Melhor valor do mapa (maior ou menor), comparando com 4 casas. Empate
 * sorteado entre os ids empatados em ordem. Mapa vazio → null.
 */
function best(values: ReadonlyMap<string, number>, dir: "max" | "min", rng: Rng): string | null {
  if (values.size === 0) return null;
  const sign = dir === "max" ? 1 : -1;
  const top = Math.max(...[...values.values()].map((v) => sign * q4(v)));
  const tied = [...values.entries()].filter(([, v]) => sign * q4(v) === top).map(([id]) => id);
  return pick(tied.sort(compareIds), rng);
}

function palateScores(input: AwardsInput, eligible: ReadonlySet<string>): Map<string, number> {
  const correct = new Map(input.dishes.map((d) => [d.dishId, d.correctGuessPosition]));
  const hits = new Map<string, number>();
  for (const r of input.ratings) {
    if (eligible.has(r.voterId) && correct.get(r.dishId) === r.ingredientGuess) {
      hits.set(r.voterId, (hits.get(r.voterId) ?? 0) + 1);
    }
  }
  return hits;
}

function bettorScores(input: AwardsInput, eligible: ReadonlySet<string>): Map<string, number> {
  const profit = new Map<string, number>();
  for (const b of input.bets) {
    if (eligible.has(b.participantId)) {
      profit.set(b.participantId, (profit.get(b.participantId) ?? 0) + b.payout - b.stake);
    }
  }
  return profit;
}

function judgeScores(input: AwardsInput, eligible: ReadonlySet<string>): Map<string, number> {
  const qMean = new Map(input.dishes.map((d) => [d.dishId, d.questionnaireMean]));
  const distances = new Map<string, number[]>();
  for (const r of input.ratings) {
    const m = qMean.get(r.dishId);
    if (m === undefined || !eligible.has(r.voterId) || !input.completeVoterIds.has(r.voterId)) continue;
    const list = distances.get(r.voterId) ?? [];
    list.push(Math.abs(voterScore(r) - m));
    distances.set(r.voterId, list);
  }
  return new Map([...distances.entries()].map(([id, d]) => [id, mean(d)]));
}

/**
 * Troféus: Paladar de ouro (mais acertos do ingrediente, ≥ 1), Rei/rainha da
 * aposta (maior lucro líquido, ≥ 1 bilhete) e Jurado justo (menor distância
 * média da média do questionário, questionário completo). Admin nunca ganha.
 */
export function computeAwards(input: AwardsInput, rng: Rng): AwardResult[] {
  const eligible = new Set(input.participants.filter((p) => p.role !== "admin").map((p) => p.id));
  return [
    { kind: "best_palate", winnerId: best(palateScores(input, eligible), "max", rng) },
    { kind: "best_bettor", winnerId: best(bettorScores(input, eligible), "max", rng) },
    { kind: "fair_judge", winnerId: best(judgeScores(input, eligible), "min", rng) },
  ];
}
