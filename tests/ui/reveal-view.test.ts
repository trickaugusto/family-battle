import { describe, expect, it } from "vitest";

import { revealMaxStep, revealView } from "../../lib/ui/reveal-view";

describe("revealView", () => {
  it("should label the qualif reveal sub-steps", () => {
    expect(revealView("qualif_revealed", 0)?.label).toBe("Suspense");
    expect(revealView("qualif_revealed", 1)?.label).toBe("Finalistas");
  });

  it("should label the grand reveal sub-steps", () => {
    expect(revealView("grand_reveal", 0)?.label).toBe("Suspense");
    expect(revealView("grand_reveal", 1)?.label).toBe("Campeão");
    expect(revealView("grand_reveal", 2)?.label).toBe("Quem fez");
  });

  it("should expose all sub-step labels for the chips", () => {
    expect(revealView("qualif_revealed", 0)?.steps).toEqual(["Suspense", "Finalistas"]);
    expect(revealView("grand_reveal", 0)?.steps).toEqual(["Suspense", "Campeão", "Quem fez"]);
  });

  it("should end the qualif reveal on the finalists, because the bets are paid when it opens", () => {
    expect(revealMaxStep("qualif_revealed")).toBe(1);
    expect(revealView("qualif_revealed", 1)?.isLast).toBe(true);
    expect(revealView("qualif_revealed", 0)?.isLast).toBe(false);
    expect(revealView("qualif_revealed", 5)?.label).toBe("Finalistas");
  });

  it("should keep three sub-steps in the grand reveal", () => {
    expect(revealMaxStep("grand_reveal")).toBe(2);
    expect(revealView("grand_reveal", 2)?.isLast).toBe(true);
  });

  it("should return null for a phase without reveal steps", () => {
    expect(revealView("tasting", 0)).toBeNull();
  });
});
