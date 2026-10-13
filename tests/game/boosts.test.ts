import { describe, expect, it } from "vitest";

import { activeBoostOn, isBoostActive, planBoosts, type PlannedBoost } from "../../lib/game/boosts";
import { createRng } from "../../lib/game/rng";

const targets = [
  { marketId: "m1", optionId: "o1" },
  { marketId: "m1", optionId: "o2" },
  { marketId: "m2", optionId: "o3" },
];
const window10 = { opensAtMs: 1_000_000, closesAtMs: 1_600_000, targets };
const seeds = Array.from({ length: 50 }, (_, i) => i);

describe("planBoosts", () => {
  it("should keep every boost 30s long and fully inside the window", () => {
    for (const s of seeds) {
      for (const b of planBoosts(window10, createRng(s))) {
        expect(b.endsAtMs - b.startsAtMs).toBe(30_000);
        expect(b.startsAtMs).toBeGreaterThan(window10.opensAtMs);
        expect(b.endsAtMs).toBeLessThanOrEqual(window10.closesAtMs);
      }
    }
  });

  it("should space boost starts 75s to 105s apart", () => {
    for (const s of seeds) {
      const starts = [window10.opensAtMs, ...planBoosts(window10, createRng(s)).map((b) => b.startsAtMs)];
      for (let i = 1; i < starts.length; i++) {
        const gap = (starts[i] as number) - (starts[i - 1] as number);
        expect(gap).toBeGreaterThanOrEqual(75_000);
        expect(gap).toBeLessThanOrEqual(105_000);
      }
    }
  });

  it("should plan 5 to 7 boosts in a 10-minute window and 2 to 3 in a 5-minute one", () => {
    const window5 = { ...window10, closesAtMs: window10.opensAtMs + 300_000 };
    for (const s of seeds) {
      const n10 = planBoosts(window10, createRng(s)).length;
      const n5 = planBoosts(window5, createRng(s)).length;
      expect(n10).toBeGreaterThanOrEqual(5);
      expect(n10).toBeLessThanOrEqual(7);
      expect(n5).toBeGreaterThanOrEqual(2);
      expect(n5).toBeLessThanOrEqual(3);
    }
  });

  it("should pick targets only among the given markets and options", () => {
    const valid = new Set(targets.map((t) => `${t.marketId}/${t.optionId}`));
    const seen = new Set<string>();
    for (const s of seeds) {
      for (const b of planBoosts(window10, createRng(s))) {
        const key = `${b.marketId}/${b.optionId}`;
        expect(valid.has(key)).toBe(true);
        seen.add(key);
      }
    }
    expect(seen).toEqual(valid);
  });

  it("should return no boosts without targets", () => {
    expect(planBoosts({ ...window10, targets: [] }, createRng(1))).toEqual([]);
  });

  it("should repeat the plan for the same seed", () => {
    expect(planBoosts(window10, createRng(4))).toEqual(planBoosts(window10, createRng(4)));
  });
});

describe("isBoostActive", () => {
  const boost: PlannedBoost = { marketId: "m1", optionId: "o1", startsAtMs: 100, endsAtMs: 30_100 };

  it("should be active at startsAtMs and inactive at endsAtMs", () => {
    expect(isBoostActive(boost, 99)).toBe(false);
    expect(isBoostActive(boost, 100)).toBe(true);
    expect(isBoostActive(boost, 30_099)).toBe(true);
    expect(isBoostActive(boost, 30_100)).toBe(false);
  });

  it("should tell whether an option has an active boost", () => {
    expect(activeBoostOn([boost], "o1", 200)).toBe(true);
    expect(activeBoostOn([boost], "o2", 200)).toBe(false);
    expect(activeBoostOn([boost], "o1", 40_000)).toBe(false);
  });
});
