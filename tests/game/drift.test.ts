import { describe, expect, it } from "vitest";

import {
  DRIFT_MAX_MS,
  DRIFT_MAX_PCT,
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

describe("openingStake", () => {
  it("should seed each option with 6 to 14 coins", () => {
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
