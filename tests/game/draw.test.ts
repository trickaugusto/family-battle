import { describe, expect, it } from "vitest";

import {
  canReroll,
  drawFrom,
  minDessertPool,
  minIngredientPool,
  planReroll,
} from "../../lib/game/draw";
import { createRng } from "../../lib/game/rng";

describe("pool minimums", () => {
  it("should require 1.5× cooks rounded up for desserts", () => {
    expect([10, 9, 2].map(minDessertPool)).toEqual([15, 14, 3]);
  });

  it("should require at least 4 ingredients", () => {
    expect([2, 10].map(minIngredientPool)).toEqual([4, 15]);
  });
});

describe("drawFrom", () => {
  it("should draw only from the available ids", () => {
    const ids = ["x", "y", "z"];
    for (let s = 0; s < 30; s++) expect(ids).toContain(drawFrom(ids, createRng(s)));
  });

  it("should throw when the pool is empty", () => {
    expect(() => drawFrom([], createRng(1))).toThrow("pool_empty");
  });
});

describe("canReroll", () => {
  it("should allow a single re-roll across dessert and ingredient", () => {
    expect(canReroll([{ isReroll: false }, { isReroll: false }])).toBe(true);
    expect(canReroll([{ isReroll: false }, { isReroll: false }, { isReroll: true }])).toBe(false);
  });
});

describe("planReroll", () => {
  it("should never re-draw the discarded item", () => {
    const pool = ["a", "b", "c", "d"];
    for (let s = 0; s < 100; s++) expect(planReroll("b", pool, createRng(s))).not.toBe("b");
  });

  it("should throw when no alternative is left for a re-roll", () => {
    expect(() => planReroll("a", ["a"], createRng(1))).toThrow("no_alternative");
    expect(() => planReroll("a", [], createRng(1))).toThrow("no_alternative");
  });
});
