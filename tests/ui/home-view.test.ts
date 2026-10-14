import { describe, expect, it } from "vitest";

import { nowCard, roleLabel, TIMELINE, timelineIndex } from "../../lib/ui/home-view";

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
  });

  it("should fall back to a generic card for later phases", () => {
    expect(nowCard("tasting").title).toBe("Evento em andamento");
    expect(nowCard("auction").title).toBe("Evento em andamento");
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
