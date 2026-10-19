import { describe, expect, it } from "vitest";

import { closeEventView } from "../../lib/ui/close-event-view";

describe("closeEventView", () => {
  it("should show nothing to confirm while idle", () => {
    expect(closeEventView("idle", false)).toBeNull();
    expect(closeEventView("idle", true)).toBeNull();
  });

  it("should ask before closing the event", () => {
    expect(closeEventView("confirming", false)).toEqual({
      question: "Encerrar o evento? Não dá pra voltar.",
      back: "Voltar",
      confirm: "Encerrar",
    });
  });

  it("should ask again when the server reports gifts still in the queue", () => {
    expect(closeEventView("confirming", true)?.confirm).toBe("Encerrar mesmo assim");
  });
});
