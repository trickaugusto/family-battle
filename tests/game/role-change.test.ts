import { describe, expect, it } from "vitest";

import { canChangeRole } from "../../lib/game/role-change";

describe("canChangeRole", () => {
  it("should allow a guest to become a cook during setup", () => {
    expect(canChangeRole({ phase: "setup", current: "guest", target: "cook", paid: false })).toBeNull();
  });

  it("should allow an unpaid cook to become a guest during setup", () => {
    expect(canChangeRole({ phase: "setup", current: "cook", target: "guest", paid: false })).toBeNull();
  });

  it("should block the change when already paid", () => {
    expect(canChangeRole({ phase: "setup", current: "cook", target: "guest", paid: true })).toBe(
      "already_paid",
    );
  });

  it("should block the change outside setup", () => {
    expect(canChangeRole({ phase: "draw_open", current: "guest", target: "cook", paid: false })).toBe(
      "not_setup",
    );
  });

  it("should block changing to the same role", () => {
    expect(canChangeRole({ phase: "setup", current: "cook", target: "cook", paid: false })).toBe(
      "same_role",
    );
  });

  it("should never let an admin change role", () => {
    expect(canChangeRole({ phase: "setup", current: "admin", target: "cook", paid: false })).toBe(
      "admin",
    );
  });
});
