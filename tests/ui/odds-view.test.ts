import { describe, expect, it } from "vitest";

import {
  betReasonText,
  canPlaceBet,
  courageBanner,
  displayOdd,
  formatOdd,
  slipOddComparison,
} from "../../lib/ui/odds-view";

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

  it("should apply the shorter final bonus window", () => {
    // At 40s the qualif still gives +30% (<60s) but the final already dropped to +20% (30s cutoff).
    const qualif = displayOdd({ marketTotal: 40, optionTotal: 10, slots: 1, elapsedMs: 40_000, boosted: false });
    const final = displayOdd({ marketTotal: 40, optionTotal: 10, slots: 1, elapsedMs: 40_000, boosted: false, stage: "final" });
    expect(final).toBeLessThan(qualif);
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

  it("should keep the qualif window by default", () => {
    expect(courageBanner(10_000)!.dropsInMs).toBe(50_000);
  });

  it("should compress the courage banner window in the final", () => {
    expect(courageBanner(10_000, "final")!.pct).toBe(30);
    expect(courageBanner(10_000, "final")!.dropsInMs).toBe(20_000); // cutoff at 30_000ms
    expect(courageBanner(40_000, "final")!.pct).toBe(20);
    expect(courageBanner(40_000, "final")!.dropsInMs).toBe(20_000); // cutoff at 60_000ms
    expect(courageBanner(95_000, "final")).toBeNull();
  });
});

describe("slipOddComparison", () => {
  const base = { marketTotal: 100, optionTotal: 10, slots: 1, elapsedMs: 200_000, boosted: false } as const;

  it("should expose the list odd (stake zero) and the staked odd side by side", () => {
    // Opção pequena (10) num pote de 100: odd de lista alta; apostar 100 derruba
    // a sua odd porque a sua aposta entra no pote e na opção.
    const cmp = slipOddComparison({ ...base, stake: 100 });
    expect(cmp.listOddBp).toBe(displayOdd(base));
    expect(cmp.stakedOddBp).toBeLessThan(cmp.listOddBp);
  });

  it("should barely move the odd when the stake is negligible against the pot", () => {
    const big = { marketTotal: 1_000_000, optionTotal: 500_000, slots: 1, elapsedMs: 200_000, boosted: false } as const;
    const cmp = slipOddComparison({ ...big, stake: 10 });
    expect(cmp.listOddBp - cmp.stakedOddBp).toBeLessThanOrEqual(2);
  });
});

describe("betReasonText", () => {
  it("should explain insufficient balance", () => {
    expect(betReasonText("insufficient_balance")).toBe("Saldo insuficiente pra essa aposta.");
  });

  it("should explain a closed window", () => {
    expect(betReasonText("window_closed")).toBe("A janela de apostas fechou.");
  });

  it("should explain an already placed bet", () => {
    expect(betReasonText("already_bet")).toBe("Você já tem um bilhete nesse mercado.");
  });

  it("should fall back to a generic message for unknown reasons", () => {
    expect(betReasonText("whatever")).toBe("Não deu pra travar a aposta.");
  });
});
