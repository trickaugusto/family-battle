import { describe, expect, it } from "vitest";

import { saveFeedback, type SaveOutcome } from "../../lib/ui/save-feedback";

describe("saveFeedback", () => {
  it("should offer to save when idle and nothing happened yet", () => {
    const fb = saveFeedback({ pending: false, outcome: "idle" });
    expect(fb.label).toBe("Salvar");
    expect(fb.busy).toBe(false);
    expect(fb.saved).toBe(false);
    expect(fb.error).toBeNull();
  });

  it("should show a working label while the save is in flight", () => {
    const fb = saveFeedback({ pending: true, outcome: "idle" });
    expect(fb.label).toBe("…");
    expect(fb.busy).toBe(true);
  });

  it("should confirm with Salvo when the last save succeeded", () => {
    const fb = saveFeedback({ pending: false, outcome: "saved" });
    expect(fb.label).toBe("Salvo ✓");
    expect(fb.saved).toBe(true);
    expect(fb.error).toBeNull();
  });

  it("should surface an error message when the last save failed", () => {
    const outcome: SaveOutcome = "error";
    const fb = saveFeedback({ pending: false, outcome });
    expect(fb.label).toBe("Salvar");
    expect(fb.saved).toBe(false);
    expect(fb.error).toBe("Não deu pra salvar. Tente de novo.");
  });

  it("should prefer the working label over a previous success while saving again", () => {
    const fb = saveFeedback({ pending: true, outcome: "saved" });
    expect(fb.label).toBe("…");
    expect(fb.busy).toBe(true);
    expect(fb.saved).toBe(false);
  });

  it("should not mark saved nor error while a retry is in flight after a failure", () => {
    const fb = saveFeedback({ pending: true, outcome: "error" });
    expect(fb.busy).toBe(true);
    expect(fb.error).toBeNull();
    expect(fb.saved).toBe(false);
  });
});
