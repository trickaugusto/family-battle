import { describe, expect, it } from "vitest";

import { createRng } from "../../lib/game/rng";
import { assignTastingNumbers, guessOptions } from "../../lib/game/tasting";

const norm = (s: string) => s.trim().toLowerCase();

describe("assignTastingNumbers", () => {
  it("should number only the given dishes with a permutation of 1..n", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const out = assignTastingNumbers(ids, createRng(5));
    expect(out.map((o) => o.dishId).sort()).toEqual(ids);
    expect(out.map((o) => o.tastingNumber).sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5]);
  });

  it("should repeat the numbering for the same seed", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(assignTastingNumbers(ids, createRng(5))).toEqual(assignTastingNumbers(ids, createRng(5)));
  });
});

describe("guessOptions", () => {
  const pool = ["Café", "Gengibre", "Canela", "Limão", "Maracujá", "Coco"];

  it("should build 4 distinct options with the correct one exactly once", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { options, correctPosition } = guessOptions("Canela", pool, createRng(seed));
      expect(new Set(options.map(norm)).size).toBe(4);
      expect(options.filter((o) => norm(o) === "canela")).toHaveLength(1);
      expect(options[correctPosition - 1]).toBe("Canela");
      expect(options.every((o) => pool.includes(o))).toBe(true);
    }
  });

  it("should treat 'Café' and ' café ' as the same ingredient", () => {
    const dupes = ["Café", " café ", "Gengibre", "Canela", "Limão"];
    for (let seed = 0; seed < 20; seed++) {
      const { options } = guessOptions("Café", dupes, createRng(seed));
      expect(options.filter((o) => norm(o) === "café")).toHaveLength(1);
      expect(new Set(options.map(norm)).size).toBe(4);
    }
  });

  it("should throw when there are fewer than 3 distinct wrong ingredients", () => {
    expect(() => guessOptions("Café", ["Café", "café", "Gengibre", "Canela"], createRng(1))).toThrow();
  });

  it("should put the correct answer in every position across seeds", () => {
    const positions = new Set(
      Array.from({ length: 50 }, (_, s) => guessOptions("Café", pool, createRng(s)).correctPosition),
    );
    expect(positions).toEqual(new Set([1, 2, 3, 4]));
  });
});
