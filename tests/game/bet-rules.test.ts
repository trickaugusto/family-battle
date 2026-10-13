import { describe, expect, it } from "vitest";

import { needsReconfirm, validateBet, type BetCheckInput } from "../../lib/game/bet-rules";
import { DEFAULT_CONFIG } from "../../lib/game/config";

const ok: BetCheckInput = {
  role: "guest",
  isFinalist: false,
  stage: "qualif",
  stake: 50,
  balance: 200,
  alreadyBet: false,
  nowMs: 1_000,
  opensAtMs: 0,
  closesAtMs: 600_000,
  config: DEFAULT_CONFIG,
};

describe("validateBet", () => {
  it("should accept a valid bet", () => {
    expect(validateBet(ok)).toBeNull();
  });

  it("should reject bets from the admin", () => {
    expect(validateBet({ ...ok, role: "admin" })).toBe("admin_cannot_bet");
  });

  it("should reject a finalist betting in the final and allow them in the qualif", () => {
    expect(validateBet({ ...ok, isFinalist: true, stage: "final" })).toBe("finalist_cannot_bet_final");
    expect(validateBet({ ...ok, isFinalist: true, stage: "qualif" })).toBeNull();
  });

  it("should reject non-integer, NaN or infinite stakes", () => {
    for (const stake of [10.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validateBet({ ...ok, stake })).toBe("invalid_stake");
    }
  });

  it("should reject stakes below 10 or above 100", () => {
    expect(validateBet({ ...ok, stake: 9 })).toBe("stake_out_of_range");
    expect(validateBet({ ...ok, stake: 101 })).toBe("stake_out_of_range");
    expect(validateBet({ ...ok, stake: 10 })).toBeNull();
    expect(validateBet({ ...ok, stake: 100 })).toBeNull();
  });

  it("should reject a stake above the balance", () => {
    expect(validateBet({ ...ok, stake: 60, balance: 59 })).toBe("insufficient_balance");
    expect(validateBet({ ...ok, stake: 60, balance: 60 })).toBeNull();
  });

  it("should reject a second bet in the same market", () => {
    expect(validateBet({ ...ok, alreadyBet: true })).toBe("already_bet");
  });

  it("should reject a bet at exactly closesAtMs and accept one at closesAtMs - 1", () => {
    expect(validateBet({ ...ok, nowMs: 600_000 })).toBe("window_closed");
    expect(validateBet({ ...ok, nowMs: 599_999 })).toBeNull();
  });

  it("should reject a bet before the window opens", () => {
    expect(validateBet({ ...ok, opensAtMs: 5_000, nowMs: 4_999 })).toBe("window_not_open");
    expect(validateBet({ ...ok, opensAtMs: 5_000, nowMs: 5_000 })).toBeNull();
  });
});

describe("needsReconfirm", () => {
  it("should ask for reconfirmation only when the odd went down", () => {
    expect(needsReconfirm(16_000, 16_545)).toBe(true);
    expect(needsReconfirm(16_545, 16_545)).toBe(false);
    expect(needsReconfirm(17_000, 16_545)).toBe(false);
  });
});
