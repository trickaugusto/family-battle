import { describe, expect, it } from "vitest";

import { canPlaceBet, courageBanner, displayOdd, formatOdd } from "../../lib/ui/odds-view";

describe("formatOdd", () => {
  it("should format basis points as a comma odd with an x suffix", () => {
    expect(formatOdd(26_100)).toBe("2,61x");
    expect(formatOdd(10_000)).toBe("1,00x");
  });
});

describe("displayOdd", () => {
  it("should quote the list odd with stake zero", () => {
    // marketTotal 90, optionTotal 10, 1 vaga, sem bônus, sem turbo.
    const bp = displayOdd({ marketTotal: 90, optionTotal: 10, slots: 1, elapsedMs: 200_000, boosted: false });
    expect(formatOdd(bp)).toBe("9,00x");
  });

  it("should apply the courage bonus in the first minute", () => {
    const plain = displayOdd({ marketTotal: 90, optionTotal: 10, slots: 1, elapsedMs: 200_000, boosted: false });
    const early = displayOdd({ marketTotal: 90, optionTotal: 10, slots: 1, elapsedMs: 0, boosted: false });
    expect(early).toBeGreaterThan(plain);
  });
});

describe("canPlaceBet", () => {
  it("should allow a stake within the balance", () => {
    expect(canPlaceBet({ stake: 10, balance: 50 })).toBe(true);
  });

  it("should allow a stake equal to the balance", () => {
    expect(canPlaceBet({ stake: 50, balance: 50 })).toBe(true);
  });

  it("should block a stake above the balance", () => {
    expect(canPlaceBet({ stake: 60, balance: 50 })).toBe(false);
  });

  it("should block when the balance is unknown", () => {
    expect(canPlaceBet({ stake: 10, balance: null })).toBe(false);
  });
});

describe("courageBanner", () => {
  it("should show the active courage tier and the ms until it drops", () => {
    const banner = courageBanner(10_000); // 10s desde a abertura
    expect(banner).not.toBeNull();
    expect(banner!.pct).toBe(30);
    expect(banner!.dropsInMs).toBe(50_000);
  });

  it("should be null after the third minute", () => {
    expect(courageBanner(200_000)).toBeNull();
  });
});
