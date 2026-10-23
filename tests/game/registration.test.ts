import { describe, expect, it } from "vitest";

import { normalizeName, roleFromChoice, canSignupAs } from "../../lib/game/registration";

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

describe("canSignupAs", () => {
  it("should let a cook sign up only before the draw opens", () => {
    expect(canSignupAs("cook", "setup")).toBe(true);
    expect(canSignupAs("cook", "draw_open")).toBe(false);
    expect(canSignupAs("cook", "tasting")).toBe(false);
  });

  it("should let a guest sign up until the event closes", () => {
    expect(canSignupAs("guest", "setup")).toBe(true);
    expect(canSignupAs("guest", "auction")).toBe(true);
    expect(canSignupAs("guest", "closed")).toBe(false);
  });
});
