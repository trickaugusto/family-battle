import { describe, expect, it } from "vitest";

import { advanceCtaState, dayCtaEmphasis, nextRevealLabel } from "../../lib/ui/admin-day-cta";

describe("advanceCtaState", () => {
  it("should show the stage cta while idle and not confirmable", () => {
    const state = advanceCtaState({ pending: false, confirmable: false, cta: "Abrir check-in" });
    expect(state.label).toBe("Abrir check-in");
    expect(state.busy).toBe(false);
    expect(state.disabled).toBe(false);
  });

  it("should switch the label to confirm-anyway when the server asks to confirm", () => {
    const state = advanceCtaState({ pending: false, confirmable: true, cta: "Abrir check-in" });
    expect(state.label).toBe("Avançar mesmo assim");
  });

  it("should keep the confirm-anyway label while pending", () => {
    const state = advanceCtaState({ pending: true, confirmable: true, cta: "Abrir check-in" });
    expect(state.label).toBe("Avançar mesmo assim");
    expect(state.busy).toBe(true);
    expect(state.disabled).toBe(true);
  });

  it("should be busy and disabled while the action is in flight", () => {
    const state = advanceCtaState({ pending: true, confirmable: false, cta: "Iniciar leilão" });
    expect(state.label).toBe("Iniciar leilão");
    expect(state.busy).toBe(true);
    expect(state.disabled).toBe(true);
  });
});

describe("nextRevealLabel", () => {
  it("should name the next reveal sub-step", () => {
    expect(nextRevealLabel("Finalistas")).toBe("Mostrar: Finalistas");
  });
});

describe("dayCtaEmphasis", () => {
  it("should make the phase button primary when nothing else is pending", () => {
    expect(dayCtaEmphasis({ revealsLeft: false, windowOpen: false })).toEqual({
      advance: "primary",
      closeNow: "secondary",
    });
  });

  it("should demote the phase button while reveal steps are left", () => {
    expect(dayCtaEmphasis({ revealsLeft: true, windowOpen: false }).advance).toBe("secondary");
  });

  it("should make closing the bets the main action while the window is open", () => {
    expect(dayCtaEmphasis({ revealsLeft: false, windowOpen: true })).toEqual({
      advance: "secondary",
      closeNow: "primary",
    });
  });
});
