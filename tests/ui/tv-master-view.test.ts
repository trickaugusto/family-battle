import { describe, expect, it } from "vitest";

import { momentIndexForPhase } from "../../lib/game/sponsorship";
import { tvMasterFor } from "../../lib/ui/tv/master-view";

const masters = [{ name: "A" }, { name: "B" }, { name: "C" }];

describe("tvMasterFor", () => {
  it("should show the master of the moment on a phase change", () => {
    const r = tvMasterFor({ phase: "tasting", lastSeenPhase: "checkin", masters });
    expect(r).toEqual(masters[momentIndexForPhase("tasting") % masters.length]);
  });

  it("should show on the first visit with no phase seen", () => {
    expect(tvMasterFor({ phase: "tasting", lastSeenPhase: null, masters })).not.toBeNull();
  });

  it("should stay quiet when the phase did not change", () => {
    expect(tvMasterFor({ phase: "tasting", lastSeenPhase: "tasting", masters })).toBeNull();
  });

  it("should stay quiet on betting openings", () => {
    expect(tvMasterFor({ phase: "qualif_betting", lastSeenPhase: "tasting", masters })).toBeNull();
    expect(tvMasterFor({ phase: "final_betting", lastSeenPhase: "grand_reveal", masters })).toBeNull();
  });

  it("should stay quiet without a paid master", () => {
    expect(tvMasterFor({ phase: "tasting", lastSeenPhase: "checkin", masters: [] })).toBeNull();
  });
});
