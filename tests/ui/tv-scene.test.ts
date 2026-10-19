import { describe, expect, it } from "vitest";

import { showsSponsorChrome, tvScene, type TvSceneName } from "../../lib/ui/tv/scene";
import { PHASES, type Phase } from "../../lib/game/types";

const EXPECTED: Record<Phase, TvSceneName> = {
  setup: "entrance",
  draw_open: "entrance",
  draw_closed: "entrance",
  checkin: "entrance",
  tasting: "odds",
  qualif_betting: "odds",
  qualif_revealed: "finalists",
  final_voting: "odds",
  final_betting: "odds",
  grand_reveal: "grand",
  auction: "auction",
  closed: "closing",
};

describe("tvScene", () => {
  it("should map every phase to a scene", () => {
    expect(PHASES.length).toBe(12);
    for (const phase of PHASES) {
      expect(tvScene(phase)).toBe(EXPECTED[phase]);
    }
  });
});

describe("showsSponsorChrome", () => {
  it("should hide the sponsor chrome during the two reveals", () => {
    expect(showsSponsorChrome("finalists")).toBe(false);
    expect(showsSponsorChrome("grand")).toBe(false);
  });

  it("should show the sponsor chrome in every other scene", () => {
    for (const scene of ["entrance", "odds", "auction", "closing"] as const) {
      expect(showsSponsorChrome(scene)).toBe(true);
    }
  });
});
