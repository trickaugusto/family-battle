import { describe, expect, it } from "vitest";

import { q4 } from "../../lib/game/stats";

describe("q4", () => {
  it("should treat two floats of the same exact score as equal at a half-way point", () => {
    // 2101/800 = 2.62625, que um caminho de soma diferente devolve como 2.6262499999999998.
    expect(q4(2.6262499999999998)).toBe(q4(2101 / 800));
    expect(q4(2101 / 800)).toBe(26263);
  });

  it("should still tell apart scores that differ at the 4th decimal", () => {
    expect(q4(2.6262)).not.toBe(q4(2.6263));
  });
});
