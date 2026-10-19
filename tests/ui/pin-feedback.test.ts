import { describe, expect, it } from "vitest";

import { pinFeedback } from "../../lib/ui/pin-feedback";

describe("pinFeedback", () => {
  it("should be busy while a complete pin is being sent", () => {
    const r = pinFeedback({ digits: 4, len: 4, pinPhase: "enter", inFlight: true, error: null });
    expect(r.busy).toBe(true);
    expect(r.status).toBe("Entrando…");
  });

  it("should not be busy while creating the pin", () => {
    const r = pinFeedback({ digits: 4, len: 4, pinPhase: "create", inFlight: true, error: null });
    expect(r.busy).toBe(false);
    expect(r.status).toBe(null);
  });

  it("should not be busy with an incomplete pin", () => {
    const r = pinFeedback({ digits: 3, len: 4, pinPhase: "enter", inFlight: true, error: null });
    expect(r.busy).toBe(false);
    expect(r.status).toBe(null);
  });

  it("should stop being busy when the server answers with an error", () => {
    const r = pinFeedback({ digits: 4, len: 4, pinPhase: "enter", inFlight: true, error: "PIN errado" });
    expect(r.busy).toBe(false);
    expect(r.status).toBe(null);
  });

  it("should announce the status only while busy", () => {
    const idle = pinFeedback({ digits: 4, len: 4, pinPhase: "enter", inFlight: false, error: null });
    expect(idle.busy).toBe(false);
    expect(idle.status).toBe(null);
  });
});
