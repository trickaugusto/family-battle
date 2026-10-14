import { describe, expect, it } from "vitest";

import { normalizeName, roleFromChoice } from "../../lib/game/registration";

describe("normalizeName", () => {
  it("should trim and collapse inner whitespace", () => {
    expect(normalizeName("  Tia   Lu ")).toBe("Tia Lu");
  });

  it("should reject an empty name", () => {
    expect(normalizeName("   ")).toBeNull();
  });

  it("should reject a name longer than 40 chars", () => {
    expect(normalizeName("a".repeat(41))).toBeNull();
  });

  it("should keep a 40-char name", () => {
    expect(normalizeName("a".repeat(40))).toBe("a".repeat(40));
  });
});

describe("roleFromChoice", () => {
  it("should map 'cook' to the cook role with active status", () => {
    expect(roleFromChoice("cook")).toEqual({ role: "cook", cookStatus: "active" });
  });

  it("should map 'guest' to the guest role with null status", () => {
    expect(roleFromChoice("guest")).toEqual({ role: "guest", cookStatus: null });
  });
});
