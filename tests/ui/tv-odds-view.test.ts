import { describe, expect, it } from "vitest";

import type { OddsMarket, OddsOption } from "../../lib/server/read/odds";
import {
  liveLabel,
  marketFootLabel,
  showCourageBanner,
  bettingClosed,
  countdown,
  courageDropNotice,
  newlyBoosted,
  oddTrend,
  optionLabel,
  potLine,
  progressLine,
  tvTopOptions,
  waitingDone,
  waitingLabel,
} from "../../lib/ui/tv/odds-view";

function option(dishNumber: number | null, stakedTotal: number, boosted = false) {
  return {
    optionId: `o${dishNumber ?? "x"}`,
    dishId: dishNumber === null ? null : `d${dishNumber}`,
    dishNumber,
    key: null,
    stakedTotal,
    realStaked: stakedTotal,
    boosted,
    driftPct: 0,
  };
}

const market: OddsMarket = {
  marketId: "m1",
  kind: "leader",
  stage: "qualif",
  slots: 1,
  options: [
    option(1, 80), // favorite (biggest pool, lowest odd)
    option(2, 10), // longshot (smallest pool, highest odd)
    option(3, 20),
    option(4, 40),
  ],
};

describe("tvTopOptions", () => {
  it("should pick the three most-backed options, favorite first", () => {
    const top = tvTopOptions(market);
    expect(top).toHaveLength(3);
    // biggest pool → favorite → rank 1; the longshot (#2, pool 10) is cut.
    expect(top[0]!.rank).toBe(1);
    expect(top[0]!.number).toBe(1);
    expect(top[1]!.number).toBe(4);
    expect(top[2]!.number).toBe(3);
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

  it("should label dish rows by tasting number", () => {
    const top = tvTopOptions(market);
    expect(top.map((o) => o.label)).toEqual(["#1", "#4", "#3"]);
  });

  it("should label margin rows by the key name", () => {
    const marginMarket: OddsMarket = {
      marketId: "m2",
      kind: "margin",
      stage: "final",
      slots: 1,
      options: [
        { optionId: "ot", dishId: null, dishNumber: null, key: "tight", stakedTotal: 10, realStaked: 10, boosted: false, driftPct: 0 },
        { optionId: "ob", dishId: null, dishNumber: null, key: "blowout", stakedTotal: 40, realStaked: 40, boosted: false, driftPct: 0 },
      ],
    };
    const top = tvTopOptions(marginMarket, 2);
    expect(top.map((o) => o.label).sort()).toEqual(["Apertada", "Lavada"]);
  });

  it("should apply each option's drift to the displayed odd but not to the ranking", () => {
    // #2 has the bigger pool, so it is the favorite and ranks first.
    const noDrift: OddsMarket = {
      marketId: "md",
      kind: "leader",
      stage: "qualif",
      slots: 1,
      options: [option(1, 20), option(2, 22)],
    };
    expect(tvTopOptions(noDrift, 2).map((o) => o.number)).toEqual([2, 1]);

    // Drift the favorite's odd down and the longshot's up: the ranking holds
    // (it follows the pool, not the odd), but the displayed odd moves.
    const withDrift: OddsMarket = {
      ...noDrift,
      options: [
        { ...option(1, 20), driftPct: 10 },
        { ...option(2, 22), driftPct: -10 },
      ],
    };
    const top = tvTopOptions(withDrift, 2);
    expect(top.map((o) => o.number)).toEqual([2, 1]);
    // The favorite's odd is lower with the negative drift than without it.
    const favoriteNoDrift = tvTopOptions(noDrift, 2)[0]!;
    expect(top[0]!.oddBp).toBeLessThan(favoriteNoDrift.oddBp);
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

describe("progressLine", () => {
  it("should count who answered and who is missing", () => {
    expect(progressLine(3, 8)).toBe("3 de 8 já responderam · faltam 5");
  });

  it("should say everyone answered when none are missing", () => {
    expect(progressLine(8, 8)).toBe("8 de 8 já responderam · faltam 0");
  });

  it("should never report a negative missing count", () => {
    expect(progressLine(9, 8)).toBe("9 de 8 já responderam · faltam 0");
  });

  it("should handle an empty universe", () => {
    expect(progressLine(0, 0)).toBe("0 de 0 já responderam · faltam 0");
  });
});

describe("waitingDone", () => {
  it("should be done when everyone has answered", () => {
    expect(waitingDone(8, 8)).toBe(true);
  });

  it("should be done when more answered than counted", () => {
    expect(waitingDone(9, 8)).toBe(true);
  });

  it("should not be done while someone is still missing", () => {
    expect(waitingDone(3, 8)).toBe(false);
  });

  it("should not be done with an empty universe", () => {
    expect(waitingDone(0, 0)).toBe(false);
  });
});

describe("optionLabel", () => {
  function dishOption(dishNumber: number | null): OddsOption {
    return {
      optionId: "o",
      dishId: dishNumber === null ? null : `d${dishNumber}`,
      dishNumber,
      key: null,
      stakedTotal: 0,
      realStaked: 0,
      boosted: false, driftPct: 0,
    };
  }

  function marginOption(key: string): OddsOption {
    return {
      optionId: "o",
      dishId: null,
      dishNumber: null,
      key,
      stakedTotal: 0,
      realStaked: 0,
      boosted: false, driftPct: 0,
    };
  }

  it("should label a dish option by its tasting number", () => {
    expect(optionLabel(dishOption(3))).toBe("#3");
  });

  it("should label the margin keys by name", () => {
    expect(optionLabel(marginOption("tight"))).toBe("Apertada");
    expect(optionLabel(marginOption("blowout"))).toBe("Lavada");
  });

  it("should fall back to a dash when a dish has no tasting number", () => {
    expect(optionLabel(dishOption(null))).toBe("#—");
  });
});

describe("bettingClosed", () => {
  it("should be closed when a betting window has elapsed", () => {
    expect(bettingClosed("qualif_betting", 1_000, 2_000)).toBe(true);
    expect(bettingClosed("final_betting", 1_000, 2_000)).toBe(true);
  });

  it("should be open while the window still runs", () => {
    expect(bettingClosed("qualif_betting", 5_000, 2_000)).toBe(false);
    expect(bettingClosed("final_betting", 5_000, 2_000)).toBe(false);
  });

  it("should never close outside a betting phase", () => {
    expect(bettingClosed("tasting", 1_000, 2_000)).toBe(false);
    expect(bettingClosed("final_voting", 1_000, 2_000)).toBe(false);
  });

  it("should stay open without a known close time", () => {
    expect(bettingClosed("qualif_betting", null, 2_000)).toBe(false);
  });
});

describe("oddTrend", () => {
  it("should point up when the odd rose from the previous reading", () => {
    expect(oddTrend(30_000, 31_000)).toBe("up");
  });

  it("should point down when the odd fell from the previous reading", () => {
    expect(oddTrend(31_000, 30_000)).toBe("down");
  });

  it("should show no arrow when the odd did not change", () => {
    expect(oddTrend(30_000, 30_000)).toBeNull();
  });

  it("should show no arrow on the first reading", () => {
    expect(oddTrend(null, 30_000)).toBeNull();
  });
});

describe("courageDropNotice", () => {
  it("should announce the new step when the courage bonus drops", () => {
    expect(courageDropNotice(30, 20)).toBe("Bônus de coragem caiu pra 20%");
    expect(courageDropNotice(20, 10)).toBe("Bônus de coragem caiu pra 10%");
  });

  it("should announce the end when the courage bonus reaches zero", () => {
    expect(courageDropNotice(10, 0)).toBe("Acabou o bônus de coragem");
  });

  it("should stay silent when the step did not change", () => {
    expect(courageDropNotice(30, 30)).toBeNull();
    expect(courageDropNotice(0, 0)).toBeNull();
  });

  it("should stay silent when the bonus did not fall", () => {
    expect(courageDropNotice(20, 30)).toBeNull();
  });
});

describe("newlyBoosted", () => {
  it("should list options that just became boosted", () => {
    expect(newlyBoosted(["a"], ["a", "b"])).toEqual(["b"]);
  });

  it("should ignore options that were already boosted", () => {
    expect(newlyBoosted(["a", "b"], ["a", "b"])).toEqual([]);
  });

  it("should ignore options whose boost ended", () => {
    expect(newlyBoosted(["a", "b"], ["a"])).toEqual([]);
  });

  it("should list every new boost from an empty start", () => {
    expect(newlyBoosted([], ["x", "y"])).toEqual(["x", "y"]);
  });

  it("should return nothing when nothing is boosted", () => {
    expect(newlyBoosted([], [])).toEqual([]);
  });
});

describe("liveLabel", () => {
  it("should name the qualifying bets", () => {
    expect(liveLabel("qualif")).toBe("AO VIVO · Apostas da classificatória");
  });

  it("should name the final bets", () => {
    expect(liveLabel("final")).toBe("AO VIVO · Apostas da final");
  });
});

describe("marketFootLabel", () => {
  it("should say top 3 when the market has more than 3 options", () => {
    expect(marketFootLabel(1, 5)).toBe("1 vaga · top 3");
  });

  it("should leave out top 3 when every option is on screen", () => {
    expect(marketFootLabel(1, 2)).toBe("1 vaga");
  });

  it("should count several slots", () => {
    expect(marketFootLabel(2, 6)).toBe("2 vagas · top 3");
  });
});

describe("showCourageBanner", () => {
  it("should show the banner while the bonus is above zero", () => {
    expect(showCourageBanner(10)).toBe(true);
  });

  it("should hide the banner once the bonus is over", () => {
    expect(showCourageBanner(0)).toBe(false);
  });
});
