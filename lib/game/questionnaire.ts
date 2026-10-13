import type { GameConfig } from "./config";
import type { QualifDish, RatingInput } from "./scoring";
import { compareIds } from "./stats";
import type { Credit } from "./types";

/** Pratos que o votante avalia: todos menos o próprio (sem marcação). */
export function dishesToRate(dishIds: readonly string[], ownDishId: string | null): string[] {
  return dishIds.filter((id) => id !== ownDishId);
}

/** Completo = avaliou todos os pratos menos o próprio. Só aí vem o +20. */
export function isQuestionnaireComplete(
  ratedDishIds: readonly string[],
  dishIds: readonly string[],
  ownDishId: string | null,
): boolean {
  const rated = new Set(ratedDishIds);
  return dishesToRate(dishIds, ownDishId).every((id) => rated.has(id));
}

/**
 * Créditos dos palpites certos do ingrediente: uma linha só por votante
 * (acertos × valor), sem dizer em qual prato acertou. Quem zerou não recebe linha.
 */
export function ingredientHitCredits(
  dishes: readonly QualifDish[],
  ratings: readonly RatingInput[],
  config: GameConfig,
): Credit[] {
  const correct = new Map(dishes.map((d) => [d.dishId, d.correctGuessPosition]));
  const hits = new Map<string, number>();
  for (const r of ratings) {
    const position = correct.get(r.dishId);
    if (position === undefined) throw new Error(`palpite para prato fora da batalha: ${r.dishId}`);
    if (r.ingredientGuess === position) hits.set(r.voterId, (hits.get(r.voterId) ?? 0) + 1);
  }
  return [...hits.entries()]
    .sort(([a], [b]) => compareIds(a, b))
    .map(([participantId, n]) => ({
      participantId,
      amount: n * config.coins.ingredientHit,
      reason: "ingredient_hit" as const,
    }));
}
