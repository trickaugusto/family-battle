import { describe, expect, it } from "vitest";

import { splitPot } from "../../lib/game/pot";

describe("splitPot", () => {
  it("should give R$10 to the runner-up and the rest to the champion", () => {
    expect(splitPot(10)).toEqual({ potCents: 10_000, firstCents: 9_000, secondCents: 1_000 });
    expect(splitPot(8)).toEqual({ potCents: 8_000, firstCents: 7_000, secondCents: 1_000 });
    expect(splitPot(2)).toEqual({ potCents: 2_000, firstCents: 1_000, secondCents: 1_000 });
  });

  it("should reject fewer than 2 paid cooks or a non-integer count", () => {
    for (const n of [1, 0, 2.5, Number.NaN]) {
      expect(() => splitPot(n)).toThrow(RangeError);
    }
  });
});
