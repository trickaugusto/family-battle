import { describe, expect, it } from "vitest";

import { computeAwards, type AwardsInput } from "../../lib/game/awards";
import { createRng } from "../../lib/game/rng";
import type { RatingInput } from "../../lib/game/scoring";

type Answers = [number, number, number, number];
const r = (voterId: string, dishId: string, a: Answers, ingredientGuess: 1 | 2 | 3 | 4 = 1): RatingInput => ({
  voterId,
  dishId,
  tasty: a[0],
  looks: a[1],
  creative: a[2],
  faithful: a[3],
  ingredientGuess,
});

const people = [
  { id: "admin", role: "admin" as const },
  { id: "ana", role: "guest" as const },
  { id: "bia", role: "cook" as const },
  { id: "caio", role: "guest" as const },
];
const dishes = [
  { dishId: "d1", correctGuessPosition: 1 as const, questionnaireMean: 3 },
  { dishId: "d2", correctGuessPosition: 1 as const, questionnaireMean: 4 },
];
const base: AwardsInput = { participants: people, ratings: [], dishes, completeVoterIds: new Set(), bets: [] };
const winner = (input: AwardsInput, kind: string, seed = 1) =>
  computeAwards(input, createRng(seed)).find((a) => a.kind === kind)?.winnerId;

describe("computeAwards", () => {
  it("should return the three awards in a fixed order", () => {
    expect(computeAwards(base, createRng(1)).map((a) => a.kind)).toEqual(["best_palate", "best_bettor", "fair_judge"]);
  });

  it("should give best palate to the most ingredient hits and nobody when there are no hits", () => {
    const ratings = [r("ana", "d1", [3, 3, 3, 3], 1), r("ana", "d2", [3, 3, 3, 3], 1), r("bia", "d1", [3, 3, 3, 3], 1), r("bia", "d2", [3, 3, 3, 3], 2)];
    expect(winner({ ...base, ratings }, "best_palate")).toBe("ana");
    const misses = ratings.map((x) => ({ ...x, ingredientGuess: 3 as const }));
    expect(winner({ ...base, ratings: misses }, "best_palate")).toBeNull();
  });

  it("should give best bettor to the highest net profit and ignore people without bets", () => {
    const bets = [
      { participantId: "ana", stake: 100, payout: 165 },
      { participantId: "bia", stake: 50, payout: 0 },
      { participantId: "bia", stake: 10, payout: 70 },
    ];
    expect(winner({ ...base, bets }, "best_bettor")).toBe("ana");
    expect(winner(base, "best_bettor")).toBeNull();
  });

  it("should let a negative profit win when it is the best among bettors", () => {
    expect(winner({ ...base, bets: [{ participantId: "caio", stake: 50, payout: 0 }] }, "best_bettor")).toBe("caio");
  });

  it("should give fair judge to the smallest average distance among complete questionnaires", () => {
    const ratings = [
      r("ana", "d1", [3, 3, 3, 3]),
      r("ana", "d2", [4, 4, 4, 4]),
      r("bia", "d1", [5, 5, 5, 5]),
      r("bia", "d2", [4, 4, 4, 4]),
      r("caio", "d1", [3, 3, 3, 3]),
    ];
    expect(winner({ ...base, ratings, completeVoterIds: new Set(["ana", "bia"]) }, "fair_judge")).toBe("ana");
    expect(winner({ ...base, ratings, completeVoterIds: new Set(["bia"]) }, "fair_judge")).toBe("bia");
    expect(winner({ ...base, ratings, completeVoterIds: new Set() }, "fair_judge")).toBeNull();
  });

  it("should never award the admin", () => {
    const input: AwardsInput = {
      ...base,
      participants: [people[0] as (typeof people)[number]],
      ratings: [r("admin", "d1", [3, 3, 3, 3], 1)],
      completeVoterIds: new Set(["admin"]),
      bets: [{ participantId: "admin", stake: 10, payout: 100 }],
    };
    expect(computeAwards(input, createRng(1)).map((a) => a.winnerId)).toEqual([null, null, null]);
  });

  it("should break ties by the seed, reproducibly", () => {
    const ratings = [r("ana", "d1", [3, 3, 3, 3], 1), r("bia", "d1", [3, 3, 3, 3], 1)];
    const input = { ...base, ratings };
    expect(winner(input, "best_palate", 5)).toBe(winner(input, "best_palate", 5));
    const winners = new Set(Array.from({ length: 50 }, (_, s) => winner(input, "best_palate", s)));
    expect(winners).toEqual(new Set(["ana", "bia"]));
  });
});
