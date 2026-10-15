import { describe, expect, it } from "vitest";

import { homeCta, nowCard, roleLabel, TIMELINE, timelineIndex } from "../../lib/ui/home-view";

describe("roleLabel", () => {
  it("should label roles without gender", () => {
    expect(roleLabel("admin")).toBe("Organizador");
    expect(roleLabel("cook")).toBe("Cozinheiro");
    expect(roleLabel("guest")).toBe("Só come e vota");
  });
});

describe("nowCard", () => {
  it("should show the waiting card in setup", () => {
    const card = nowCard("setup");
    expect(card.title).toBe("Aguardando o sorteio");
    expect(card.sub).toContain("sorteio");
  });

  it("should show the draw card at draw_open", () => {
    expect(nowCard("draw_open").title).toBe("Sorteio aberto");
    expect(nowCard("draw_open").sub).toContain("re-roll");
  });

  it("should drop the 'sorteie' call once the cook already drew both", () => {
    const card = nowCard("draw_open", true);
    expect(card.title).toBe("Sorteio feito");
    expect(card.sub).not.toContain("re-roll");
  });

  it("should show the day-phase cards", () => {
    expect(nowCard("tasting").title).toBe("Prove e dê notas");
    expect(nowCard("qualif_betting").title).toBe("Apostas abertas");
    expect(nowCard("final_voting").title).toBe("A final começou");
  });

  it("should still fall back for phases without a day action (reveals)", () => {
    expect(nowCard("qualif_revealed").title).toBe("Evento em andamento");
  });
});

describe("homeCta", () => {
  it("should link each day phase to its screen", () => {
    expect(homeCta("tasting")).toEqual({ label: "Responder", href: "degustacao" });
    expect(homeCta("qualif_betting")).toEqual({ label: "Apostar", href: "apostas" });
    expect(homeCta("final_voting")).toEqual({ label: "Ir pra final", href: "final" });
    expect(homeCta("final_betting")).toEqual({ label: "Apostar", href: "apostas" });
  });

  it("should give no CTA in a reveal phase", () => {
    expect(homeCta("qualif_revealed")).toBeNull();
    expect(homeCta("grand_reveal")).toBeNull();
  });
});

describe("timelineIndex", () => {
  it("should map each phase to its timeline step", () => {
    expect(timelineIndex("setup")).toBe(-1);
    expect(timelineIndex("draw_open")).toBe(0);
    expect(timelineIndex("checkin")).toBe(1);
    expect(timelineIndex("tasting")).toBe(2);
    expect(timelineIndex("auction")).toBe(TIMELINE.length - 1);
  });

  it("should have 8 timeline labels", () => {
    expect(TIMELINE).toHaveLength(8);
  });
});
