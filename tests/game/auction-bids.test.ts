import { describe, expect, it } from "vitest";

import {
  isValidStartBid,
  randomStartBid,
  randomStartBids,
  startBidRange,
  stepStartBid,
  voterFloor,
} from "../../lib/game/auction-bids";
import { DEFAULT_CONFIG, parseGameConfig } from "../../lib/game/config";
import { createRng } from "../../lib/game/rng";

const range = startBidRange(DEFAULT_CONFIG);

describe("start bid guardrails", () => {
  it("should derive a 220 floor from the default config", () => {
    expect(voterFloor(DEFAULT_CONFIG)).toBe(220);
  });

  it("should cap the start bid at 30 with the default config", () => {
    expect(range).toEqual({ min: 10, max: 30 });
  });

  it("should follow the floor when coins are recalibrated", () => {
    const config = parseGameConfig({ coins: { start: 200 } });
    expect(voterFloor(config)).toBe(320);
    expect(startBidRange(config)).toEqual({ min: 10, max: 45 });
  });

  it("should never go below 10 even with a tiny floor", () => {
    const config = parseGameConfig({ coins: { start: 0, vote: 0, auctionBonus: 0 } });
    expect(startBidRange(config)).toEqual({ min: 10, max: 10 });
  });
});

describe("randomStartBids", () => {
  it("should draw only multiples of 5 inside the range", () => {
    const bids = randomStartBids(1_000, range, createRng(42));
    expect(bids).toHaveLength(1_000);
    expect(new Set(bids)).toEqual(new Set([10, 15, 20, 25, 30]));
    expect(randomStartBid(range, createRng(1)) % 5).toBe(0);
  });

  it("should be deterministic for the same seed", () => {
    expect(randomStartBids(25, range, createRng(7))).toEqual(randomStartBids(25, range, createRng(7)));
  });
});

describe("stepStartBid", () => {
  it("should saturate at the edges when stepping", () => {
    expect(stepStartBid(30, 1, range)).toBe(30);
    expect(stepStartBid(10, -1, range)).toBe(10);
    expect(stepStartBid(20, 1, range)).toBe(25);
    expect(stepStartBid(20, -1, range)).toBe(15);
  });
});

describe("isValidStartBid", () => {
  it("should reject values off the step or out of range", () => {
    expect(isValidStartBid(10, range)).toBe(true);
    expect(isValidStartBid(30, range)).toBe(true);
    expect(isValidStartBid(12, range)).toBe(false);
    expect(isValidStartBid(5, range)).toBe(false);
    expect(isValidStartBid(35, range)).toBe(false);
    expect(isValidStartBid(20.5, range)).toBe(false);
  });
});
