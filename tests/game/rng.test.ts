import { describe, expect, it } from "vitest";

import { createRng, pick, shuffle } from "../../lib/game/rng";

function sequence(seed: number, n = 10, max = 100): number[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.int(max));
}

describe("createRng", () => {
  it("should produce the same sequence for the same seed", () => {
    expect(sequence(42)).toEqual(sequence(42));
  });

  it("should produce a different sequence for a different seed", () => {
    expect(sequence(42)).not.toEqual(sequence(43));
  });

  it("should return integers in [0, max) covering all values", () => {
    const values = sequence(7, 1000, 6);
    expect(values.every((v) => Number.isInteger(v) && v >= 0 && v < 6)).toBe(true);
    expect(new Set(values).size).toBe(6);
  });

  it("should reject a seed that is not a uint32", () => {
    for (const seed of [-1, 2 ** 32, 1.5, Number.NaN]) {
      expect(() => createRng(seed)).toThrow(RangeError);
    }
  });

  it("should reject a non-positive or non-integer max", () => {
    const rng = createRng(1);
    for (const max of [0, -1, 1.5, Number.NaN]) {
      expect(() => rng.int(max)).toThrow(RangeError);
    }
  });
});

describe("shuffle", () => {
  it("should shuffle into a permutation without mutating the input", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input, createRng(3));
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });
});

describe("pick", () => {
  it("should throw on an empty list", () => {
    expect(() => pick([], createRng(1))).toThrow();
  });
});
