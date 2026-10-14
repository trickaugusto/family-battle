import { describe, expect, it } from "vitest";

import { nextStep } from "../../lib/ui/panel-view";

describe("nextStep", () => {
  it("should offer 'Liberar sorteio' in setup", () => {
    expect(nextStep("setup")).toEqual({
      chip: "INSCRIÇÕES ABERTAS",
      cta: "Liberar sorteio",
      to: "draw_open",
    });
  });

  it("should offer to close the draw in draw_open", () => {
    expect(nextStep("draw_open")).toEqual({
      chip: "SORTEIO ABERTO",
      cta: "Fechar o sorteio e montar os pratos",
      to: "draw_closed",
    });
  });

  it("should offer nothing from draw_closed onward", () => {
    expect(nextStep("draw_closed")).toBeNull();
    expect(nextStep("checkin")).toBeNull();
    expect(nextStep("auction")).toBeNull();
  });
});
