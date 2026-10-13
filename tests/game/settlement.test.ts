import { describe, expect, it } from "vitest";

import { createRng } from "../../lib/game/rng";
import type { RankedDish } from "../../lib/game/scoring";
import { qualifWinners, settleBets, type BetInput } from "../../lib/game/settlement";

/** Ranking de n pratos "d1".."dn" em ordem, com o desvio de cada um. */
function ranking(stdDevs: readonly number[]): RankedDish[] {
  return stdDevs.map((stdDev, i) => ({
    dishId: `d${i + 1}`,
    rank: i + 1,
    score: 5 - i * 0.1,
    questionnaireMean: 5 - i * 0.1,
    ingredientScore: 3,
    tastyAvg: 4,
    stdDev,
    hits: 0,
    guesses: 0,
  }));
}

describe("qualifWinners", () => {
  it("should pick leader, runner-up and lantern and no controversial with 3 or 4 dishes", () => {
    expect(qualifWinners(ranking([1, 1, 1]), createRng(1))).toEqual({
      leader: "d1",
      runnerUp: "d2",
      lantern: "d3",
      controversial: null,
    });
    expect(qualifWinners(ranking([1, 1, 1, 1]), createRng(1)).controversial).toBeNull();
  });

  it("should pick the most divided dish among positions 3..n-1", () => {
    expect(qualifWinners(ranking([0, 0, 0.5, 1.2, 0]), createRng(1)).controversial).toBe("d4");
  });

  it("should never pick the top 2 or the last as controversial", () => {
    expect(qualifWinners(ranking([3, 3, 0.5, 0.4, 3]), createRng(1)).controversial).toBe("d3");
  });

  it("should not depend on the input order of the ranking", () => {
    const r = ranking([0, 0, 0.5, 1.2, 0]);
    expect(qualifWinners([...r].reverse(), createRng(1))).toEqual(qualifWinners(r, createRng(1)));
  });

  it("should break a controversial tie by the seed", () => {
    const r = ranking([0, 0, 1, 1, 1, 0]);
    const pickFor = (seed: number) => qualifWinners(r, createRng(seed)).controversial;
    expect(pickFor(3)).toBe(pickFor(3));
    const picks = new Set(Array.from({ length: 50 }, (_, s) => pickFor(s)));
    expect(picks).toEqual(new Set(["d3", "d4", "d5"]));
  });

  it("should never let a dish win two markets for any n from 5 to 12", () => {
    const gen = createRng(2026);
    for (let n = 5; n <= 12; n++) {
      for (let k = 0; k < 200; k++) {
        const stdDevs = Array.from({ length: n }, () => gen.int(5) / 2);
        const w = qualifWinners(ranking(stdDevs), createRng(k));
        const ids = [w.leader, w.runnerUp, w.lantern, w.controversial];
        expect(new Set(ids).size).toBe(4);
      }
    }
  });

  it("should reject fewer than 3 dishes", () => {
    expect(() => qualifWinners(ranking([1, 1]), createRng(1))).toThrow();
  });
});

describe("settleBets", () => {
  const bets: BetInput[] = [
    { betId: "b1", participantId: "ana", optionId: "o1", stake: 100, lockedOddBp: 16_545 },
    { betId: "b2", participantId: "bia", optionId: "o2", stake: 50, lockedOddBp: 40_000 },
  ];

  it("should pay winners floor(stake × odd) and give losers 0", () => {
    expect(settleBets(bets, "o1")).toEqual({
      settlements: [
        { betId: "b1", payout: 165 },
        { betId: "b2", payout: 0 },
      ],
      credits: [{ participantId: "ana", amount: 165, reason: "bet_win" }],
    });
  });

  it("should pay nobody when no bet hit the winning option", () => {
    expect(settleBets(bets, "o9").credits).toEqual([]);
  });
});
