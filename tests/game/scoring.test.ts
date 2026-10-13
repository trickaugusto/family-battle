import { describe, expect, it } from "vitest";

import { createRng } from "../../lib/game/rng";
import {
  scoreQualif,
  trimmedMean,
  voterScore,
  type QualifDish,
  type RatingInput,
} from "../../lib/game/scoring";

function rating(
  voterId: string,
  dishId: string,
  [tasty, looks, creative, faithful]: [number, number, number, number],
  ingredientGuess: 1 | 2 | 3 | 4 = 1,
): RatingInput {
  return { voterId, dishId, tasty, looks, creative, faithful, ingredientGuess };
}

const dish = (dishId: string, correctGuessPosition: 1 | 2 | 3 | 4 = 1): QualifDish => ({
  dishId,
  correctGuessPosition,
});

describe("voterScore", () => {
  it("should weigh a voter's answers 40/15/15/20 on a 1–5 scale", () => {
    expect(voterScore(rating("v", "d", [5, 5, 5, 5]))).toBe(5);
    expect(voterScore(rating("v", "d", [1, 1, 1, 1]))).toBe(1);
    expect(voterScore(rating("v", "d", [5, 1, 1, 1]))).toBeCloseTo(2.7778, 4);
  });
});

describe("trimmedMean", () => {
  it("should keep all scores with fewer than 3 and drop the extremes with 3 or more", () => {
    expect(trimmedMean([1, 5])).toBe(3);
    expect(trimmedMean([1, 3, 5])).toBe(3);
    expect(trimmedMean([1, 2, 3, 4, 10])).toBe(3);
  });
});

describe("scoreQualif", () => {
  it("should turn guesses into 1 + 4 × hit rate", () => {
    const voters = Array.from({ length: 10 }, (_, i) => `v${i}`);
    const make = (hits: number) =>
      voters.map((v, i) => rating(v, "d1", [3, 3, 3, 3], i < hits ? 1 : 2));
    const score = (hits: number) => scoreQualif([dish("d1")], make(hits), createRng(1))[0];
    expect(score(0)?.ingredientScore).toBe(1);
    expect(score(5)?.ingredientScore).toBe(3);
    expect(score(10)?.ingredientScore).toBe(5);
    expect(score(5)).toMatchObject({ hits: 5, guesses: 10 });
  });

  it("should combine 90% questionnaire and 10% ingredient", () => {
    const ratings = [
      rating("a", "d1", [4, 4, 4, 4], 1),
      rating("b", "d1", [4, 4, 4, 4], 2),
      rating("c", "d1", [4, 4, 4, 4], 2),
    ];
    const [r] = scoreQualif([dish("d1")], ratings, createRng(1));
    expect(r?.questionnaireMean).toBe(4);
    expect(r?.score).toBeCloseTo(0.9 * 4 + 0.1 * (1 + 4 / 3), 10);
  });

  it("should rank dishes by score descending", () => {
    const ratings = [rating("a", "d1", [2, 2, 2, 2]), rating("a", "d2", [5, 5, 5, 5])];
    const ranked = scoreQualif([dish("d1"), dish("d2")], ratings, createRng(1));
    expect(ranked.map((r) => [r.dishId, r.rank])).toEqual([
      ["d2", 1],
      ["d1", 2],
    ]);
  });

  it("should break a score tie by the tasty average", () => {
    // Mesma nota ponderada (250/90), "gostoso" 5 contra 1.
    const ratings = [rating("a", "d1", [1, 5, 5, 3]), rating("a", "d2", [5, 1, 1, 1])];
    const ranked = scoreQualif([dish("d1"), dish("d2")], ratings, createRng(1));
    expect(ranked.map((r) => r.dishId)).toEqual(["d2", "d1"]);
  });

  it("should break a full tie by the seed, reproducibly", () => {
    const dishes = [dish("d1"), dish("d2")];
    const ratings = [rating("a", "d1", [3, 3, 3, 3]), rating("a", "d2", [3, 3, 3, 3])];
    const order = (seed: number) =>
      scoreQualif(dishes, ratings, createRng(seed))
        .map((r) => r.dishId)
        .join(",");
    expect(order(7)).toBe(order(7));
    const orders = new Set(Array.from({ length: 50 }, (_, i) => order(i + 1)));
    expect(orders).toEqual(new Set(["d1,d2", "d2,d1"]));
  });

  it("should not depend on the input order of dishes", () => {
    const ratings = [rating("a", "d1", [3, 3, 3, 3]), rating("a", "d2", [3, 3, 3, 3])];
    const a = scoreQualif([dish("d1"), dish("d2")], ratings, createRng(9));
    const b = scoreQualif([dish("d2"), dish("d1")], ratings, createRng(9));
    expect(a).toEqual(b);
  });

  it("should score a dish without ratings as 1 and still rank every dish", () => {
    const ratings = [rating("a", "d1", [4, 4, 4, 4])];
    const ranked = scoreQualif([dish("d1"), dish("d2"), dish("d3")], ratings, createRng(1));
    const empty = ranked.find((r) => r.dishId === "d2");
    expect(empty).toMatchObject({
      score: 1,
      questionnaireMean: 1,
      ingredientScore: 1,
      tastyAvg: 1,
      stdDev: 0,
      hits: 0,
      guesses: 0,
    });
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(ranked.every((r) => Number.isFinite(r.score))).toBe(true);
  });

  it("should compute the population std dev of voter scores without trimming", () => {
    const ratings = [rating("a", "d1", [1, 1, 1, 1]), rating("b", "d1", [5, 5, 5, 5])];
    expect(scoreQualif([dish("d1")], ratings, createRng(1))[0]?.stdDev).toBe(2);
  });

  it("should compute the tasty average without trimming", () => {
    const ratings = [
      rating("a", "d1", [1, 3, 3, 3]),
      rating("b", "d1", [2, 3, 3, 3]),
      rating("c", "d1", [5, 3, 3, 3]),
    ];
    expect(scoreQualif([dish("d1")], ratings, createRng(1))[0]?.tastyAvg).toBeCloseTo(8 / 3, 10);
  });

  it("should reject a rating for a dish that is not in the battle", () => {
    expect(() => scoreQualif([dish("d1")], [rating("a", "dX", [3, 3, 3, 3])], createRng(1))).toThrow();
  });
});
