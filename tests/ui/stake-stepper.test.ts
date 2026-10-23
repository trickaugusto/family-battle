import { describe, expect, it } from "vitest";

import { canStartBet, maxStakeFor, stepStake } from "../../lib/ui/stake-stepper";

describe("stepStake", () => {
  it("should never go below the minimum stake", () => {
    // No "−" com o stake já no mínimo (10), continua em 10, nunca 0.
    expect(stepStake({ current: 10, delta: -10, balance: 100 })).toBe(10);
    expect(stepStake({ current: 20, delta: -10, balance: 100 })).toBe(10);
  });

  it("should not exceed the balance", () => {
    // Saldo 30: o "+" não passa de 30, mesmo pedindo mais.
    expect(stepStake({ current: 20, delta: 10, balance: 30 })).toBe(30);
    expect(stepStake({ current: 30, delta: 10, balance: 30 })).toBe(30);
  });

  it("should not exceed the hard cap of 100", () => {
    expect(stepStake({ current: 100, delta: 10, balance: 100000 })).toBe(100);
  });

  it("should snap the current stake into range when the balance shrank below it", () => {
    // Saldo caiu pra 40 mas o stepper estava em 60: clampa pra 40.
    expect(stepStake({ current: 60, delta: 0, balance: 40 })).toBe(40);
  });

  it("should treat an unknown balance as the hard cap", () => {
    expect(stepStake({ current: 50, delta: 10, balance: null })).toBe(60);
  });
});

describe("maxStakeFor", () => {
  it("should be the balance when it is under the hard cap", () => {
    expect(maxStakeFor(40)).toBe(40);
  });

  it("should be the hard cap when the balance is larger", () => {
    expect(maxStakeFor(500)).toBe(100);
  });

  it("should be the hard cap when the balance is unknown", () => {
    expect(maxStakeFor(null)).toBe(100);
  });
});

describe("canStartBet", () => {
  it("should block the bet when the balance is below the minimum", () => {
    expect(canStartBet(0)).toBe(false);
    expect(canStartBet(9)).toBe(false);
  });

  it("should allow the bet when the balance covers the minimum stake", () => {
    expect(canStartBet(10)).toBe(true);
    expect(canStartBet(55)).toBe(true);
  });

  it("should block the bet when the balance is unknown", () => {
    expect(canStartBet(null)).toBe(false);
  });
});
