import { describe, expect, it } from "vitest";

import { DEFAULT_CONFIG, parseGameConfig } from "../../lib/game/config";

describe("parseGameConfig", () => {
  it("should return the defaults for an empty object", () => {
    expect(parseGameConfig({})).toEqual(DEFAULT_CONFIG);
  });

  it("should match the values of the business rules", () => {
    expect(DEFAULT_CONFIG).toEqual({
      coins: {
        start: 100,
        organize: 50,
        cook: 50,
        vote: 20,
        ingredientHit: 10,
        podium: [500, 300, 150],
        auctionBonus: 100,
      },
      bets: { minStake: 10, maxStake: 100 },
      enabledMarkets: ["leader", "runner_up", "lantern", "controversial", "duel", "margin"],
      windows: { qualifMs: 600_000, finalMs: 300_000 },
    });
  });

  it("should override only the provided values", () => {
    const c = parseGameConfig({ coins: { start: 200 } });
    expect(c.coins.start).toBe(200);
    expect(c.coins.cook).toBe(50);
  });

  it("should reject negative coin values", () => {
    expect(() => parseGameConfig({ coins: { vote: -1 } })).toThrow();
  });

  it("should reject a min stake above the max stake", () => {
    expect(() => parseGameConfig({ bets: { minStake: 200, maxStake: 100 } })).toThrow();
  });

  it("should reject an unknown key in coins", () => {
    expect(() => parseGameConfig({ coins: { bogus: 1 } })).toThrow();
  });

  it("should reject an unknown top-level key", () => {
    // Nome antigo em snake_case que o seed usava; agora não é mais aceito.
    expect(() => parseGameConfig({ markets: [] })).toThrow();
  });
});
