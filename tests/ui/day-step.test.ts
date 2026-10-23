import { describe, expect, it } from "vitest";

import { dayStep } from "../../lib/ui/day-step";

describe("dayStep", () => {
  it("should move draw_closed to check-in", () => {
    const step = dayStep("draw_closed");
    expect(step).toMatchObject({ to: "checkin", cta: "Abrir check-in" });
  });

  it("should move checkin to tasting", () => {
    expect(dayStep("checkin")?.to).toBe("tasting");
    expect(dayStep("checkin")?.cta).toBe("Começar a degustação");
  });

  it("should move tasting to the qualif betting", () => {
    const step = dayStep("tasting");
    expect(step?.to).toBe("qualif_betting");
    expect(step?.cta).toBe("Fechar notas e abrir apostas");
  });

  it("should move qualif_betting to the reveal", () => {
    expect(dayStep("qualif_betting")?.to).toBe("qualif_revealed");
  });

  it("should move qualif_revealed to the final vote", () => {
    expect(dayStep("qualif_revealed")?.to).toBe("final_voting");
  });

  it("should move final_voting to the final betting", () => {
    expect(dayStep("final_voting")?.to).toBe("final_betting");
  });

  it("should move final_betting to the grand reveal", () => {
    expect(dayStep("final_betting")?.to).toBe("grand_reveal");
  });

  it("should offer starting the auction after the grand reveal", () => {
    expect(dayStep("grand_reveal")).toEqual({
      chip: "GRANDE REVELAÇÃO",
      cta: "Iniciar leilão",
      to: "auction",
      closeable: false,
      final: false,
    });
  });

  it("should offer closing the event during the auction", () => {
    expect(dayStep("auction")).toEqual({
      chip: "LEILÃO",
      cta: "Encerrar leilão e evento",
      to: "closed",
      closeable: false,
      final: true,
    });
  });

  it("should mark only closing the event as the final step", () => {
    expect(dayStep("tasting")?.final).toBe(false);
    expect(dayStep("final_betting")?.final).toBe(false);
    expect(dayStep("auction")?.final).toBe(true);
  });

  it("should offer nothing once closed", () => {
    expect(dayStep("closed")).toBeNull();
  });

  it("should flag the betting phases as closeable", () => {
    expect(dayStep("qualif_betting")?.closeable).toBe(true);
    expect(dayStep("final_betting")?.closeable).toBe(true);
    expect(dayStep("tasting")?.closeable).toBe(false);
  });
});

describe("isRevealPhase", () => {
  it("should be true in the two reveal phases", async () => {
    const { isRevealPhase } = await import("../../lib/ui/day-step");
    expect(isRevealPhase("qualif_revealed")).toBe(true);
    expect(isRevealPhase("grand_reveal")).toBe(true);
    expect(isRevealPhase("tasting")).toBe(false);
  });
});
