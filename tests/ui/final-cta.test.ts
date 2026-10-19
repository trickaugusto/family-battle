import { describe, expect, it } from "vitest";

import { finalCtaState } from "../../lib/ui/final-cta";

describe("finalCtaState", () => {
  it("should ask to confirm the vote when a finalist is selected and not pending", () => {
    const s = finalCtaState({ pending: false, hasChoice: true });
    expect(s.label).toBe("Confirmar voto");
    expect(s.busy).toBe(false);
    expect(s.disabled).toBe(false);
  });

  it("should disable the button when no finalist is selected", () => {
    const s = finalCtaState({ pending: false, hasChoice: false });
    expect(s.disabled).toBe(true);
    expect(s.busy).toBe(false);
    expect(s.label).toBe("Confirmar voto");
  });

  it("should be busy and disabled while the vote is being registered", () => {
    const s = finalCtaState({ pending: true, hasChoice: true });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });

  it("should stay disabled while pending even without a choice", () => {
    const s = finalCtaState({ pending: true, hasChoice: false });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });
});
