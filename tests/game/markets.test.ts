import { describe, expect, it } from "vitest";

import { DEFAULT_CONFIG, parseGameConfig } from "../../lib/game/config";
import { marketsToOpen } from "../../lib/game/markets";

const five = ["d1", "d2", "d3", "d4", "d5"];

describe("marketsToOpen", () => {
  it("should open 4 qualif markets with one option per dish for 5 dishes", () => {
    const markets = marketsToOpen("qualif", five, DEFAULT_CONFIG);
    expect(markets.map((m) => m.kind)).toEqual(["leader", "runner_up", "lantern", "controversial"]);
    for (const m of markets) {
      expect(m.options).toEqual(five.map((dishId) => ({ dishId })));
    }
  });

  it("should not open the controversial market with 4 dishes", () => {
    const kinds = marketsToOpen("qualif", five.slice(0, 4), DEFAULT_CONFIG).map((m) => m.kind);
    expect(kinds).toEqual(["leader", "runner_up", "lantern"]);
  });

  it("should open duel with 2 dishes and margin with tight and blowout in the final", () => {
    expect(marketsToOpen("final", ["d1", "d2"], DEFAULT_CONFIG)).toEqual([
      { kind: "duel", options: [{ dishId: "d1" }, { dishId: "d2" }] },
      { kind: "margin", options: [{ key: "tight" }, { key: "blowout" }] },
    ]);
  });

  it("should skip markets disabled in the config", () => {
    const config = parseGameConfig({ enabledMarkets: ["leader", "duel"] });
    expect(marketsToOpen("qualif", five, config).map((m) => m.kind)).toEqual(["leader"]);
    expect(marketsToOpen("final", ["d1", "d2"], config).map((m) => m.kind)).toEqual(["duel"]);
  });

  it("should reject a final with other than 2 dishes", () => {
    expect(() => marketsToOpen("final", ["d1"], DEFAULT_CONFIG)).toThrow();
  });
});
