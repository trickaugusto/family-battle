import { describe, expect, it } from "vitest";

import { newlyBoosted } from "../../app/e/[code]/apostas/apostas-highlights";

describe("newlyBoosted", () => {
  it("should flag an option that was not boosted before and is boosted now", () => {
    expect(newlyBoosted(["a"], ["a", "b"])).toEqual(["b"]);
  });

  it("should not flag an option that was already boosted", () => {
    expect(newlyBoosted(["a", "b"], ["a", "b"])).toEqual([]);
  });

  it("should flag nothing on the first reading when there is no previous set", () => {
    expect(newlyBoosted(null, ["a", "b"])).toEqual([]);
  });

  it("should ignore an option that stopped being boosted", () => {
    expect(newlyBoosted(["a", "b"], ["a"])).toEqual([]);
  });

  it("should report multiple new boosts in the order they appear now", () => {
    expect(newlyBoosted([], ["x", "y"])).toEqual(["x", "y"]);
  });
});
