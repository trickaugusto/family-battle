import { describe, expect, it } from "vitest";

import { panelStage, preparationChecklist } from "../../lib/ui/admin-panel-view";

describe("panelStage", () => {
  it("should map setup to the inscrições stage", () => {
    const s = panelStage("setup", { paidCooks: 7, totalCooks: 9 });
    expect(s).not.toBeNull();
    expect(s!.chip).toBe("INSCRIÇÕES ABERTAS");
    expect(s!.chipTone).toBe("lime");
    expect(s!.stepCount).toBe("etapa 1 de 3");
    expect(s!.nextTitle).toBe("Fechar inscrições e liberar o sorteio");
    expect(s!.cta).toBe("Liberar sorteio");
    expect(s!.to).toBe("draw_open");
  });

  it("should warn about unpaid cooks in the inscrições stage", () => {
    expect(panelStage("setup", { paidCooks: 7, totalCooks: 9 })!.warn).toBe(
      "2 cozinheiros ainda não pagaram. Quem não pagou vira só come e vota.",
    );
    expect(panelStage("setup", { paidCooks: 9, totalCooks: 9 })!.warn).toBeNull();
    expect(panelStage("setup", { paidCooks: 8, totalCooks: 9 })!.warn).toContain("1 cozinheiro ainda não pagou");
  });

  it("should map draw_open to the sorteio stage", () => {
    const s = panelStage("draw_open", { paidCooks: 9, totalCooks: 9 });
    expect(s!.chip).toBe("SORTEIO ABERTO");
    expect(s!.chipTone).toBe("pink");
    expect(s!.stepCount).toBe("etapa 2 de 3");
    expect(s!.cta).toBe("Começar o evento");
    expect(s!.to).toBe("draw_closed");
  });

  it("should map draw_closed to the dia-do-evento stage", () => {
    const s = panelStage("draw_closed", { paidCooks: 9, totalCooks: 9 });
    expect(s!.chip).toBe("DIA DO EVENTO");
    expect(s!.chipTone).toBe("gold");
    expect(s!.stepCount).toBe("etapa 3 de 3");
    expect(s!.cta).toBe("Abrir check-in");
    expect(s!.to).toBe("checkin");
  });

  it("should return null once the day is running (handled by the day panel)", () => {
    expect(panelStage("tasting", { paidCooks: 9, totalCooks: 9 })).toBeNull();
  });
});

describe("preparationChecklist", () => {
  it("should merge people and payments into one row and keep the pool row", () => {
    const rows = preparationChecklist({
      people: 12,
      cooks: 9,
      paidCooks: 7,
      potReais: 70,
      desserts: 15,
      dessertMin: 14,
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      ok: false,
      title: "Participantes & inscrições",
      sub: "12 pessoas · 7 de 9 pagaram · pote R$ 70",
      href: "participantes",
    });
    expect(rows[1]).toMatchObject({
      ok: true,
      title: "Pool de sobremesas",
      sub: "15 cadastradas · mínimo 14",
      href: "cadastros",
    });
  });

  it("should mark the participants row ok when every cook paid", () => {
    const rows = preparationChecklist({
      people: 10,
      cooks: 9,
      paidCooks: 9,
      potReais: 90,
      desserts: 15,
      dessertMin: 14,
    });
    expect(rows[0]!.ok).toBe(true);
    expect(rows[0]!.sub).toBe("10 pessoas · 9 de 9 pagaram · pote R$ 90");
  });

  it("should mark the pool pending when below the minimum", () => {
    const rows = preparationChecklist({
      people: 10,
      cooks: 9,
      paidCooks: 9,
      potReais: 90,
      desserts: 10,
      dessertMin: 14,
    });
    expect(rows[1]!.ok).toBe(false);
  });
});
