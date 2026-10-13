import { describe, expect, it } from "vitest";

import {
  isLocked,
  isValidPin,
  normalizeEventCode,
  PIN_LOCK_MS,
  PIN_MAX_FAILS,
  pinLength,
  registerPinFailure,
} from "../../lib/game/identity";

describe("normalizeEventCode", () => {
  it("should normalize ' ntau' to 'NTAU'", () => {
    expect(normalizeEventCode(" ntau")).toBe("NTAU");
  });

  it("should reject codes with O, I or L", () => {
    expect(normalizeEventCode("NTAO")).toBeNull();
    expect(normalizeEventCode("NTAI")).toBeNull();
    expect(normalizeEventCode("NTAL")).toBeNull();
  });

  it("should reject codes that are not 4 letters", () => {
    expect(normalizeEventCode("NTA")).toBeNull();
    expect(normalizeEventCode("NTAUU")).toBeNull();
    expect(normalizeEventCode("NT4U")).toBeNull();
  });
});

describe("pinLength and isValidPin", () => {
  it("should require 6 digits for admin and 4 for others", () => {
    expect(pinLength("admin")).toBe(6);
    expect(pinLength("cook")).toBe(4);
    expect(pinLength("guest")).toBe(4);
    expect(isValidPin("123456", "admin")).toBe(true);
    expect(isValidPin("1234", "admin")).toBe(false);
    expect(isValidPin("1234", "cook")).toBe(true);
    expect(isValidPin("12345", "cook")).toBe(false);
  });

  it("should reject non-digit PINs", () => {
    expect(isValidPin("12a4", "cook")).toBe(false);
    expect(isValidPin("    ", "cook")).toBe(false);
    expect(isValidPin("12 4", "cook")).toBe(false);
  });
});

describe("PIN lockout", () => {
  it("should lock on the 5th failure for 10 minutes and reset the counter", () => {
    const now = 1_000_000;
    let fails = 0;
    let last = registerPinFailure(fails, now);
    for (let i = 1; i < PIN_MAX_FAILS; i++) {
      expect(last.lockedUntilMs).toBeNull();
      expect(last.fails).toBe(i);
      last = registerPinFailure(last.fails, now);
    }
    expect(last.fails).toBe(0);
    expect(last.lockedUntilMs).toBe(now + PIN_LOCK_MS);
    expect(PIN_LOCK_MS).toBe(600_000);
  });

  it("should not be locked once lockedUntil has passed", () => {
    const lockedUntil = 2_000_000;
    expect(isLocked(lockedUntil, lockedUntil - 1)).toBe(true);
    expect(isLocked(lockedUntil, lockedUntil)).toBe(false);
    expect(isLocked(lockedUntil, lockedUntil + 1)).toBe(false);
    expect(isLocked(null, 123)).toBe(false);
  });
});
