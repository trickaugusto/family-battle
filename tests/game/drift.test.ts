import { describe, expect, it } from "vitest";

import {
  DRIFT_MAX_MS,
  DRIFT_MAX_PCT,
  DRIFT_HIGH_BP,
  DRIFT_LOW_BP,
  DRIFT_LEAN_PCT,
  DRIFT_MIN_MS,
  driftAt,
  driftBucketAt,
  openingStake,
  OPENING_STAKE_MAX,
  OPENING_STAKE_MIN,
} from "../../lib/game/drift";
import { createRng } from "../../lib/game/rng";

const SEED = 123_456_789;

describe("driftBucketAt", () => {
  it("should change every 5 to 15 seconds across the whole window", () => {
    let prev = driftBucketAt(SEED, 0);
    expect(prev.startMs).toBe(0);
    for (let t = 0; t < 600_000; t += 500) {
      const b = driftBucketAt(SEED, t);
      expect(t).toBeGreaterThanOrEqual(b.startMs);
      expect(t).toBeLessThan(b.endMs);
      expect(b.endMs - b.startMs).toBeGreaterThanOrEqual(DRIFT_MIN_MS);
      expect(b.endMs - b.startMs).toBeLessThanOrEqual(DRIFT_MAX_MS);
      if (b.index !== prev.index) expect(b.startMs).toBe(prev.endMs);
      prev = b;
    }
  });

  it("should not use the same interval length every time", () => {
    const lengths = new Set<number>();
    for (let t = 0; t < 300_000; t += 1_000) {
      const b = driftBucketAt(SEED, t);
      lengths.add(b.endMs - b.startMs);
    }
    expect(lengths.size).toBeGreaterThan(3);
  });

  it("should treat a negative elapsed time as the window opening", () => {
    expect(driftBucketAt(SEED, -5_000)).toEqual(driftBucketAt(SEED, 0));
  });
});

describe("driftAt", () => {
  it("should stay a whole percentage between minus and plus the maximum", () => {
    for (let t = 0; t < 600_000; t += 3_000) {
      const d = driftAt(SEED, "opt-a", t);
      expect(Number.isInteger(d.pct)).toBe(true);
      expect(Math.abs(d.pct)).toBeLessThanOrEqual(DRIFT_MAX_PCT);
    }
  });

  it("should repeat the same drift for the same seed, option and time", () => {
    expect(driftAt(SEED, "opt-a", 42_000)).toEqual(driftAt(SEED, "opt-a", 42_000));
  });

  it("should hold the same drift inside one interval and report when it changes", () => {
    const d = driftAt(SEED, "opt-a", 0);
    expect(driftAt(SEED, "opt-a", d.changesAtMs - 1).pct).toBe(d.pct);
    expect(driftAt(SEED, "opt-a", d.changesAtMs).changesAtMs).toBeGreaterThan(d.changesAtMs);
  });

  it("should move different options differently", () => {
    const a: number[] = [];
    const b: number[] = [];
    for (let t = 0; t < 300_000; t += 7_000) {
      a.push(driftAt(SEED, "opt-a", t).pct);
      b.push(driftAt(SEED, "opt-b", t).pct);
    }
    expect(a).not.toEqual(b);
  });

  it("should actually move over time", () => {
    const seen = new Set<number>();
    for (let t = 0; t < 300_000; t += 5_000) seen.add(driftAt(SEED, "opt-a", t).pct);
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe("driftAt leaning toward the middle (D23)", () => {
  const samples = (baseOddBp: number) => {
    const out: number[] = [];
    for (let i = 0; i < 40; i++) for (let t = 0; t < 600_000; t += 9_000) out.push(driftAt(SEED + i, "opt-a", t, baseOddBp).pct);
    return out;
  };

  it("should lean down when the odd is high, and never push it up past the lean", () => {
    const pcts = samples(DRIFT_HIGH_BP);
    expect(Math.max(...pcts)).toBeLessThanOrEqual(DRIFT_LEAN_PCT);
    expect(Math.min(...pcts)).toBe(-DRIFT_MAX_PCT);
  });

  it("should lean up when the odd is low, and never pull it down past the lean", () => {
    const pcts = samples(DRIFT_LOW_BP);
    expect(Math.min(...pcts)).toBeGreaterThanOrEqual(-DRIFT_LEAN_PCT);
    expect(Math.max(...pcts)).toBe(DRIFT_MAX_PCT);
  });

  it("should stay symmetric in the middle", () => {
    const pcts = samples(30_000);
    expect(Math.min(...pcts)).toBe(-DRIFT_MAX_PCT);
    expect(Math.max(...pcts)).toBe(DRIFT_MAX_PCT);
  });

  it("should keep the old symmetric drift when no base odd is given", () => {
    expect(driftAt(SEED, "opt-a", 42_000)).toEqual(driftAt(SEED, "opt-a", 42_000, 30_000));
  });
});

describe("openingStake", () => {
  it("should seed each option with 60 to 120 coins, so one bet does not swing the market (D23)", () => {
    expect([OPENING_STAKE_MIN, OPENING_STAKE_MAX]).toEqual([60, 120]);
    const rng = createRng(SEED);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const s = openingStake(rng);
      expect(s).toBeGreaterThanOrEqual(OPENING_STAKE_MIN);
      expect(s).toBeLessThanOrEqual(OPENING_STAKE_MAX);
      seen.add(s);
    }
    expect(seen.size).toBe(OPENING_STAKE_MAX - OPENING_STAKE_MIN + 1);
  });
});
