import type { Rng } from "./rng";
import { compareIds, mean, populationStdDev, q4 } from "./stats";

export type GuessPosition = 1 | 2 | 3 | 4;

export interface RatingInput {
  voterId: string;
  dishId: string;
  tasty: number;
  looks: number;
  creative: number;
  faithful: number;
  ingredientGuess: GuessPosition;
}

export interface QualifDish {
  dishId: string;
  correctGuessPosition: GuessPosition;
}

export interface RankedDish {
  dishId: string;
  rank: number;
  score: number;
  questionnaireMean: number;
  ingredientScore: number;
  tastyAvg: number;
  stdDev: number;
  hits: number;
  guesses: number;
}

/** Nota do votante pro prato: média ponderada 40/15/15/20, na escala 1–5. */
export function voterScore(r: RatingInput): number {
  return (40 * r.tasty + 15 * r.looks + 15 * r.creative + 20 * r.faithful) / 90;
}

/** Média descartando a maior e a menor, só com 3 ou mais valores. */
export function trimmedMean(values: readonly number[]): number {
  if (values.length < 3) return mean(values);
  const sorted = [...values].sort((a, b) => a - b);
  return mean(sorted.slice(1, -1));
}

function scoreDish(dish: QualifDish, ratings: readonly RatingInput[]): Omit<RankedDish, "rank"> {
  const base = { dishId: dish.dishId, hits: 0, guesses: ratings.length };
  if (ratings.length === 0) {
    // Prato sem nenhuma nota: 1 em tudo, sem NaN.
    return { ...base, score: 1, questionnaireMean: 1, ingredientScore: 1, tastyAvg: 1, stdDev: 0 };
  }
  const scores = ratings.map(voterScore);
  const hits = ratings.filter((r) => r.ingredientGuess === dish.correctGuessPosition).length;
  const questionnaireMean = trimmedMean(scores);
  const ingredientScore = 1 + (4 * hits) / ratings.length;
  return {
    ...base,
    hits,
    score: 0.9 * questionnaireMean + 0.1 * ingredientScore,
    questionnaireMean,
    ingredientScore,
    tastyAvg: mean(ratings.map((r) => r.tasty)),
    stdDev: populationStdDev(scores),
  };
}

function groupByDish(dishes: readonly QualifDish[], ratings: readonly RatingInput[]) {
  const byDish = new Map<string, RatingInput[]>(dishes.map((d) => [d.dishId, []]));
  for (const r of ratings) {
    const list = byDish.get(r.dishId);
    if (!list) throw new Error(`nota para prato fora da batalha: ${r.dishId}`);
    list.push(r);
  }
  return byDish;
}

/**
 * Notas e ranking da classificatória, em ordem total. Desempate: nota final,
 * média de "gostoso", depois uma chave sorteada (pratos em ordem de dishId,
 * então a mesma semente sempre repete o resultado).
 */
export function scoreQualif(
  dishes: readonly QualifDish[],
  ratings: readonly RatingInput[],
  rng: Rng,
): RankedDish[] {
  const byDish = groupByDish(dishes, ratings);
  const ordered = [...dishes].sort((a, b) => compareIds(a.dishId, b.dishId));
  const scored = ordered.map((d) => ({
    dish: scoreDish(d, byDish.get(d.dishId) ?? []),
    key: rng.int(2 ** 31),
  }));
  scored.sort(
    (a, b) =>
      q4(b.dish.score) - q4(a.dish.score) ||
      q4(b.dish.tastyAvg) - q4(a.dish.tastyAvg) ||
      b.key - a.key ||
      compareIds(a.dish.dishId, b.dish.dishId),
  );
  return scored.map(({ dish }, i) => ({ ...dish, rank: i + 1 }));
}
