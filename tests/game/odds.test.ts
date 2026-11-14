import { describe, expect, it } from "vitest";

import { baseOddBp, bpFromNumeric, bpToNumeric, courageBonusPct, payout, quoteOdd } from "../../lib/game/odds";

const base = { marketTotal: 40, optionTotal: 10, slots: 1, stake: 0, elapsedMs: 600_000, boosted: false };

describe("courageBonusPct", () => {
  it("should give +30% until 59_999 ms, +20% from 60_000, +10% from 120_000 and 0 from 180_000", () => {
    expect([0, 59_999].map((ms) => courageBonusPct(ms))).toEqual([30, 30]);
    expect([60_000, 119_999].map((ms) => courageBonusPct(ms))).toEqual([20, 20]);
    expect([120_000, 179_999].map((ms) => courageBonusPct(ms))).toEqual([10, 10]);
    expect([180_000, 600_000].map((ms) => courageBonusPct(ms))).toEqual([0, 0]);
  });

  it("should keep the qualif cutoffs at 60/120/180s by default", () => {
    expect(courageBonusPct(0, "qualif")).toBe(30);
    expect(courageBonusPct(59_999, "qualif")).toBe(30);
    expect(courageBonusPct(60_000, "qualif")).toBe(20);
    expect(courageBonusPct(179_999, "qualif")).toBe(10);
    expect(courageBonusPct(180_000, "qualif")).toBe(0);
  });

  it("should halve the courage cutoffs in the final to 30/60/90s", () => {
    expect(courageBonusPct(0, "final")).toBe(30);
    expect(courageBonusPct(29_999, "final")).toBe(30);
    expect(courageBonusPct(30_000, "final")).toBe(20);
    expect(courageBonusPct(59_999, "final")).toBe(20);
    expect(courageBonusPct(60_000, "final")).toBe(10);
    expect(courageBonusPct(89_999, "final")).toBe(10);
    expect(courageBonusPct(90_000, "final")).toBe(0);
    expect(courageBonusPct(300_000, "final")).toBe(0);
  });

  it("should reject a negative elapsed time", () => {
    expect(() => courageBonusPct(-1)).toThrow(RangeError);
  });

  it("should still reject a negative elapsed time in the final", () => {
    expect(() => courageBonusPct(-1, "final")).toThrow(RangeError);
  });
});

describe("quoteOdd", () => {
  it("should quote 4.0x for an untouched 4-option market", () => {
    expect(quoteOdd(base).oddBp).toBe(40_000);
  });

  it("should ignore the own stake, so the odd on screen is the odd that locks (D23)", () => {
    expect(quoteOdd({ ...base, stake: 100, elapsedMs: 0 })).toEqual({
      oddBp: 52_000,
      bonusPct: 30,
      boosted: false,
    });
    expect(quoteOdd({ ...base, stake: 100 })).toEqual(quoteOdd(base));
  });

  it("should quote exactly 2.3x without float drift", () => {
    expect(quoteOdd({ ...base, marketTotal: 23 }).oddBp).toBe(23_000);
  });

  it("should divide the market total by the number of slots", () => {
    expect(quoteOdd({ ...base, marketTotal: 80, slots: 2 }).oddBp).toBe(40_000);
  });

  it("should clamp at 1.1x and 6x", () => {
    expect(quoteOdd({ ...base, optionTotal: 40 }).oddBp).toBe(11_000);
    expect(quoteOdd({ ...base, marketTotal: 1000 }).oddBp).toBe(60_000);
  });

  it("should multiply by 1.5 and cap at 9x when boosted", () => {
    expect(quoteOdd({ ...base, boosted: true })).toEqual({ oddBp: 60_000, bonusPct: 0, boosted: true });
    expect(quoteOdd({ ...base, marketTotal: 1000, boosted: true }).oddBp).toBe(90_000);
  });

  it("should quote the same odd with a zero drift as without one", () => {
    expect(quoteOdd({ ...base, driftPct: 0 })).toEqual(quoteOdd(base));
  });

  it("should raise the odd by the drift percentage", () => {
    expect(quoteOdd({ ...base, driftPct: 10 }).oddBp).toBe(44_000);
    expect(quoteOdd({ ...base, driftPct: -10 }).oddBp).toBe(36_000);
  });

  it("should keep the clamps after the drift", () => {
    expect(quoteOdd({ ...base, optionTotal: 1, marketTotal: 1000, driftPct: 10 }).oddBp).toBe(60_000);
    expect(quoteOdd({ ...base, marketTotal: 10, optionTotal: 10, driftPct: -10 }).oddBp).toBe(11_000);
  });

  it("should reject a drift that is not a whole number", () => {
    expect(() => quoteOdd({ ...base, driftPct: 1.5 })).toThrow();
  });

  it("should reject non-integer or non-positive totals, slots and stakes", () => {
    expect(() => quoteOdd({ ...base, stake: 10.5 })).toThrow(RangeError);
    expect(() => quoteOdd({ ...base, stake: -1 })).toThrow(RangeError);
    expect(() => quoteOdd({ ...base, optionTotal: 0 })).toThrow(RangeError);
    expect(() => quoteOdd({ ...base, slots: 0 })).toThrow(RangeError);
    expect(() => quoteOdd({ ...base, marketTotal: Number.NaN })).toThrow(RangeError);
  });
});

describe("baseOddBp", () => {
  it("should be the market odd without bonus, boost or drift, so every screen leans the drift the same way", () => {
    expect(baseOddBp({ marketTotal: 40, optionTotal: 10, slots: 1 })).toBe(40_000);
    expect(baseOddBp({ marketTotal: 80, optionTotal: 10, slots: 2 })).toBe(40_000);
    expect(baseOddBp({ marketTotal: 1000, optionTotal: 10, slots: 1 })).toBe(60_000);
    expect(baseOddBp({ marketTotal: 10, optionTotal: 10, slots: 1 })).toBe(11_000);
  });
});

describe("payout", () => {
  it("should pay floor(stake × odd) in whole coins", () => {
    expect(payout(100, 16_545)).toBe(165);
    expect(payout(100, 23_000)).toBe(230);
    expect(payout(15, 11_000)).toBe(16);
  });
});

describe("numeric(8,4) conversion", () => {
  it("should read a stored odd as exact basis points without float drift", () => {
    expect(bpFromNumeric("1.1017")).toBe(11_017);
    expect(bpFromNumeric("2.3")).toBe(23_000);
    expect(bpFromNumeric("15.0000")).toBe(150_000);
    expect(bpFromNumeric("10")).toBe(100_000);
  });

  it("should round-trip every odd between 1.1x and 15x", () => {
    for (let bp = 11_000; bp <= 150_000; bp++) {
      expect(bpFromNumeric(bpToNumeric(bp))).toBe(bp);
    }
  });

  it("should write basis points with 4 decimals", () => {
    expect(bpToNumeric(16_545)).toBe("1.6545");
    expect(bpToNumeric(23_000)).toBe("2.3000");
  });

  it("should reject malformed or over-precise stored odds", () => {
    for (const s of ["", "abc", "1.12345", "-1.5", "1e3"]) {
      expect(() => bpFromNumeric(s)).toThrow(RangeError);
    }
  });
});
