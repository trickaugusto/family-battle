import { describe, expect, it } from "vitest";

import {
  RAIL_HEIGHT_PX,
  railShowsGold,
  railState,
  silverMarquee,
  sceneHeightPx,
  type RailSlot,
} from "../../lib/ui/tv/rail";

type Named = { name: string };

const gold = (name: string): Named => ({ name });
const silver = (name: string): Named => ({ name });

describe("sceneHeightPx", () => {
  it("should reserve the rail height when the chrome is on", () => {
    expect(sceneHeightPx(true)).toBe(1080 - RAIL_HEIGHT_PX);
  });

  it("should give the scene the whole screen when the chrome is off", () => {
    expect(sceneHeightPx(false)).toBe(1080);
  });
});

describe("railShowsGold", () => {
  it("should hide the rail gold slot on the auction scene so it does not duplicate the scene card", () => {
    expect(railShowsGold("auction")).toBe(false);
  });

  it("should show the rail gold slot on the other chrome scenes", () => {
    for (const scene of ["entrance", "odds", "closing"] as const) {
      expect(railShowsGold(scene)).toBe(true);
    }
  });
});

describe("railState", () => {
  it("should show both slots when there is gold and silver", () => {
    const state = railState([gold("Doces da Dinda")], [silver("Pet do Leo")], true);
    expect(state.kind).toBe("sponsored");
    expect(state.hasGold).toBe(true);
    expect(state.hasSilver).toBe(true);
  });

  it("should keep only the silver marquee when there is no gold", () => {
    const state = railState([], [silver("Pet do Leo")], true);
    expect(state.kind).toBe("sponsored");
    expect(state.hasGold).toBe(false);
    expect(state.hasSilver).toBe(true);
  });

  it("should keep only the gold slot when there is no silver", () => {
    const state = railState([gold("Doces da Dinda")], [], true);
    expect(state.kind).toBe("sponsored");
    expect(state.hasGold).toBe(true);
    expect(state.hasSilver).toBe(false);
  });

  it("should never show the gold slot when the scene hides it, even with gold sponsors", () => {
    const state = railState([gold("Doces da Dinda")], [silver("Pet do Leo")], false);
    expect(state.hasGold).toBe(false);
    expect(state.hasSilver).toBe(true);
    expect(state.kind).toBe("sponsored");
  });

  it("should fall back to the discreet invite when there is no sponsor to show", () => {
    const state = railState([], [], true);
    expect(state.kind).toBe("invite");
    expect(state.hasGold).toBe(false);
    expect(state.hasSilver).toBe(false);
  });

  it("should fall back to the invite when the only sponsors are gold but the scene hides gold", () => {
    const state: RailSlot = railState([gold("Doces da Dinda")], [], false);
    expect(state.kind).toBe("invite");
  });
});

describe("silverMarquee", () => {
  it("should repeat a single sponsor until the strip is covered", () => {
    const m = silverMarquee(["A"]);
    expect(m.half).toEqual(["A", "A", "A", "A", "A", "A"]);
  });

  it("should alternate two sponsors one after the other", () => {
    const m = silverMarquee(["A", "B"]);
    expect(m.half).toEqual(["A", "B", "A", "B", "A", "B"]);
  });

  it("should keep the list as is when it already covers the strip", () => {
    const list = ["A", "B", "C", "D", "E", "F", "G"];
    expect(silverMarquee(list).half).toEqual(list);
  });

  it("should scale the loop duration with the number of items shown", () => {
    expect(silverMarquee(["A"]).durationSec).toBe(silverMarquee(["A", "B"]).durationSec);
    expect(silverMarquee(["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]).durationSec).toBeGreaterThan(
      silverMarquee(["A"]).durationSec,
    );
  });

  it("should return an empty loop when there are no sponsors", () => {
    expect(silverMarquee([]).half).toEqual([]);
  });
});
