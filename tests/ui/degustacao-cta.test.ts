import { describe, expect, it } from "vitest";

import { tastingCta } from "../../app/e/[code]/degustacao/cta";

describe("tastingCta", () => {
  it("should label the button 'Próximo prato' on a non-last dish and enable it once the dish is complete", () => {
    const s = tastingCta({ pending: false, isLast: false, allDone: false, dishComplete: true });
    expect(s.label).toBe("Próximo prato");
    expect(s.busy).toBe(false);
    expect(s.disabled).toBe(false);
  });

  it("should disable the button while the current dish is incomplete", () => {
    const s = tastingCta({ pending: false, isLast: false, allDone: false, dishComplete: false });
    expect(s.disabled).toBe(true);
  });

  it("should offer to send the notes on the last dish once every dish is done", () => {
    const s = tastingCta({ pending: false, isLast: true, allDone: true, dishComplete: true });
    expect(s.label).toBe("Enviar notas · +20 moedas");
    expect(s.disabled).toBe(false);
  });

  it("should warn that dishes are missing on the last dish while not all are done, and stay disabled", () => {
    const s = tastingCta({ pending: true, isLast: true, allDone: false, dishComplete: true });
    expect(s.label).toBe("Faltam pratos sem nota");
    expect(s.disabled).toBe(true);
  });

  it("should become busy and disabled while a save is pending", () => {
    const s = tastingCta({ pending: true, isLast: false, allDone: false, dishComplete: true });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });

  it("should keep the label on the last complete dish even when busy, since there is no pending label", () => {
    const s = tastingCta({ pending: true, isLast: true, allDone: true, dishComplete: true });
    expect(s.label).toBe("Enviar notas · +20 moedas");
  });
});
