import { describe, expect, it } from "vitest";

import { DEFAULT_CONFIG } from "../../lib/game/config";
import {
  dishesToRate,
  ingredientHitCredits,
  isQuestionnaireComplete,
} from "../../lib/game/questionnaire";
import type { QualifDish, RatingInput } from "../../lib/game/scoring";

const dishes = ["d1", "d2", "d3", "d4"];

function guess(voterId: string, dishId: string, ingredientGuess: 1 | 2 | 3 | 4): RatingInput {
  return { voterId, dishId, tasty: 3, looks: 3, creative: 3, faithful: 3, ingredientGuess };
}

describe("dishesToRate", () => {
  it("should hide the voter's own dish from the list", () => {
    expect(dishesToRate(dishes, "d3")).toEqual(["d1", "d2", "d4"]);
  });

  it("should list every dish for someone without a dish", () => {
    expect(dishesToRate(dishes, null)).toEqual(dishes);
  });
});

describe("isQuestionnaireComplete", () => {
  it("should count a questionnaire as complete only when every other dish is rated", () => {
    expect(isQuestionnaireComplete(["d1", "d2", "d4"], dishes, "d3")).toBe(true);
    expect(isQuestionnaireComplete(["d1", "d2"], dishes, "d3")).toBe(false);
    expect(isQuestionnaireComplete(["d1", "d2", "d4"], dishes, null)).toBe(false);
    expect(isQuestionnaireComplete(dishes, dishes, null)).toBe(true);
  });
});

describe("ingredientHitCredits", () => {
  const qualif: QualifDish[] = dishes.map((dishId) => ({ dishId, correctGuessPosition: 2 }));

  it("should credit ingredient hits in a single line per voter and none for zero hits", () => {
    const ratings = [
      guess("ana", "d1", 2),
      guess("ana", "d2", 2),
      guess("ana", "d3", 2),
      guess("ana", "d4", 1),
      guess("bia", "d1", 1),
      guess("bia", "d2", 3),
    ];
    expect(ingredientHitCredits(qualif, ratings, DEFAULT_CONFIG)).toEqual([
      { participantId: "ana", amount: 30, reason: "ingredient_hit" },
    ]);
  });

  it("should reject a rating for a dish that is not in the battle", () => {
    expect(() => ingredientHitCredits(qualif, [guess("ana", "dX", 2)], DEFAULT_CONFIG)).toThrow();
  });
});
