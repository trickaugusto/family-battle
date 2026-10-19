import { describe, expect, it } from "vitest";

import {
  MASTER_SECONDS,
  SILENT_PHASES,
  masterCountdown,
  shouldShowMaster,
} from "../../lib/ui/master-moment";

describe("shouldShowMaster", () => {
  it("should show the master card on the first visit", () => {
    expect(
      shouldShowMaster({ phase: "tasting", lastSeenPhase: null, hasMaster: true }),
    ).toBe(true);
  });

  it("should show it again when the phase changes", () => {
    expect(
      shouldShowMaster({ phase: "grand_reveal", lastSeenPhase: "auction", hasMaster: true }),
    ).toBe(true);
    // Mas não quando a fase não mudou (já vista nesta sessão).
    expect(
      shouldShowMaster({ phase: "tasting", lastSeenPhase: "tasting", hasMaster: true }),
    ).toBe(false);
  });

  it("should stay silent when the new phase opens a betting window", () => {
    for (const phase of SILENT_PHASES) {
      expect(
        shouldShowMaster({ phase, lastSeenPhase: "tasting", hasMaster: true }),
      ).toBe(false);
    }
  });

  it("should stay silent when there is no paid master", () => {
    expect(
      shouldShowMaster({ phase: "grand_reveal", lastSeenPhase: null, hasMaster: false }),
    ).toBe(false);
  });
});

describe("masterCountdown", () => {
  it("should count down from five to zero", () => {
    const start = 1_000;
    expect(masterCountdown(start, start)).toBe(MASTER_SECONDS);
    expect(masterCountdown(start, start + 1_000)).toBe(4);
    expect(masterCountdown(start, start + 4_500)).toBe(1);
    expect(masterCountdown(start, start + 5_000)).toBe(0);
    // Nunca passa de zero, mesmo depois do tempo.
    expect(masterCountdown(start, start + 9_000)).toBe(0);
  });
});
