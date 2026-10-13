import { describe, expect, it } from "vitest";

import { duelCommissions, resolveFinal } from "../../lib/game/final";

const finalists = [
  { dishId: "a", qualifRank: 1 },
  { dishId: "b", qualifRank: 2 },
] as const;

const votes = (a: number, b: number) => [...Array<string>(a).fill("a"), ...Array<string>(b).fill("b")];

describe("resolveFinal", () => {
  it("should call 6x3 a blowout and 5x3 a tight win", () => {
    expect(resolveFinal({ finalists, votes: votes(3, 6) })).toEqual({
      winnerDishId: "b",
      loserDishId: "a",
      winnerVotes: 6,
      loserVotes: 3,
      margin: "blowout",
    });
    expect(resolveFinal({ finalists, votes: votes(5, 3) }).margin).toBe("tight");
  });

  it("should give a tied duel to the better qualif rank and call it tight", () => {
    const reversed = [finalists[1], finalists[0]] as const;
    expect(resolveFinal({ finalists: reversed, votes: votes(4, 4) })).toMatchObject({
      winnerDishId: "a",
      margin: "tight",
    });
    expect(resolveFinal({ finalists, votes: [] })).toMatchObject({ winnerDishId: "a", margin: "tight" });
  });

  it("should reject a vote for a dish that is not a finalist", () => {
    expect(() => resolveFinal({ finalists, votes: ["a", "c"] })).toThrow();
  });
});

describe("duelCommissions", () => {
  it("should pay 10% of the real stake on each finalist, rounded down", () => {
    expect(
      duelCommissions([
        { cookId: "ana", realStaked: 95 },
        { cookId: "bia", realStaked: 0 },
      ]),
    ).toEqual([{ participantId: "ana", amount: 9, reason: "commission" }]);
  });

  it("should reject a non-integer or negative real stake", () => {
    expect(() => duelCommissions([{ cookId: "ana", realStaked: -1 }])).toThrow();
    expect(() => duelCommissions([{ cookId: "ana", realStaked: 1.5 }])).toThrow();
  });
});
