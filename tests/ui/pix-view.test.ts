import { describe, expect, it } from "vitest";

import { receiptMessage } from "../../lib/ui/pix-view";

describe("receiptMessage", () => {
  it("should build the receipt message with the person and event names", () => {
    expect(receiptMessage("Tia Lu", "Natal 2026")).toBe(
      "Oi! Segue o comprovante da inscrição de Tia Lu no Natal 2026.",
    );
  });
});
