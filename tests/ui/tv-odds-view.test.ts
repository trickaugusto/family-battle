import { describe, expect, it } from "vitest";

import type { OddsMarket } from "../../lib/server/read/odds";
import { countdown, potLine, tvTopOptions, waitingLabel } from "../../lib/ui/tv/odds-view";

function option(dishNumber: number | null, stakedTotal: number, boosted = false) {
  return {
    optionId: `o${dishNumber ?? "x"}`,
    dishId: dishNumber === null ? null : `d${dishNumber}`,
    dishNumber,
    key: null,
    stakedTotal,
    realStaked: stakedTotal,
    boosted,
  };
}

const market: OddsMarket = {
  marketId: "m1",
  kind: "leader",
  stage: "qualif",
  slots: 1,
  options: [
    option(1, 80), // low odd (big pool)
    option(2, 10), // high odd (small pool)
    option(3, 20),
    option(4, 40),
  ],
};

describe("tvTopOptions", () => {
  it("should pick the three best odds of a market", () => {
    const top = tvTopOptions(market);
    expect(top).toHaveLength(3);
    // smallest pool → highest odd → rank 1
    expect(top[0]!.rank).toBe(1);
    expect(top[0]!.number).toBe(2);
    expect(top[1]!.number).toBe(3);
    expect(top[2]!.number).toBe(4);
    expect(top[0]!.odd).toMatch(/x$/);
  });

  it("should break a tie by the tasting number", () => {
    const tied: OddsMarket = {
      ...market,
      options: [option(5, 20), option(3, 20), option(9, 20)],
    };
    const top = tvTopOptions(tied, 3);
    expect(top.map((o) => o.number)).toEqual([3, 5, 9]);
  });
});

describe("potLine", () => {
  it("should format the pot in reais", () => {
    expect(potLine({ potCents: 9000 })).toBe("R$ 90");
  });

  it("should show a dash without a pot", () => {
    expect(potLine(null)).toBe("—");
  });
});

describe("countdown", () => {
  it("should count down to a mm:ss clock", () => {
    expect(countdown(272_000, 0)).toBe("4:32");
  });

  it("should count down to zero and stop there", () => {
    expect(countdown(10_000, 10_000)).toBe("0:00");
    expect(countdown(10_000, 50_000)).toBe("0:00");
  });
});

describe("waitingLabel", () => {
  it("should label the waiting phases instead of a betting window", () => {
    expect(waitingLabel("tasting")).toBe("Questionário em andamento");
    expect(waitingLabel("final_voting")).toBe("Voto da final em andamento");
  });

  it("should return null during the betting windows", () => {
    expect(waitingLabel("qualif_betting")).toBeNull();
    expect(waitingLabel("final_betting")).toBeNull();
  });
});
