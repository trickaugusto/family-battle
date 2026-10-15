import { describe, expect, it } from "vitest";

import { buttonState } from "../../lib/ui/button-state";

describe("buttonState", () => {
  it("should keep the idle label and stay enabled when not pending", () => {
    const s = buttonState({ pending: false, idleLabel: "Sortear" });
    expect(s.label).toBe("Sortear");
    expect(s.busy).toBe(false);
    expect(s.disabled).toBe(false);
  });

  it("should become busy and disabled while pending", () => {
    const s = buttonState({ pending: true, idleLabel: "Sortear" });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });

  it("should swap to the pending label while pending when one is given", () => {
    const s = buttonState({ pending: true, idleLabel: "Sortear", pendingLabel: "Sorteando…" });
    expect(s.label).toBe("Sorteando…");
  });

  it("should keep the idle label while pending when no pending label is given", () => {
    const s = buttonState({ pending: true, idleLabel: "Sortear" });
    expect(s.label).toBe("Sortear");
  });

  it("should stay disabled when forced disabled even if not pending", () => {
    const s = buttonState({ pending: false, idleLabel: "Sortear", disabled: true });
    expect(s.disabled).toBe(true);
    expect(s.busy).toBe(false);
  });
});
