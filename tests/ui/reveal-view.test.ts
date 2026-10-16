import { describe, expect, it } from "vitest";

import { revealView, REVEAL_MAX_STEP } from "../../lib/ui/reveal-view";

describe("revealView", () => {
  it("should label the qualif reveal sub-steps", () => {
    expect(revealView("qualif_revealed", 0)?.label).toBe("Suspense");
    expect(revealView("qualif_revealed", 1)?.label).toBe("Finalistas");
    expect(revealView("qualif_revealed", 2)?.label).toBe("Apostas pagas");
  });

  it("should label the grand reveal sub-steps", () => {
    expect(revealView("grand_reveal", 0)?.label).toBe("Suspense");
    expect(revealView("grand_reveal", 1)?.label).toBe("Campeão");
    expect(revealView("grand_reveal", 2)?.label).toBe("Quem fez");
  });

  it("should expose all sub-step labels for the chips", () => {
    expect(revealView("qualif_revealed", 0)?.steps).toEqual(["Suspense", "Finalistas", "Apostas pagas"]);
    expect(revealView("grand_reveal", 0)?.steps).toEqual(["Suspense", "Campeão", "Quem fez"]);
  });

  it("should know when it is on the last sub-step", () => {
    expect(revealView("qualif_revealed", REVEAL_MAX_STEP)?.isLast).toBe(true);
    expect(revealView("qualif_revealed", 0)?.isLast).toBe(false);
  });

  it("should return null for a phase without reveal steps", () => {
    expect(revealView("tasting", 0)).toBeNull();
  });
});
