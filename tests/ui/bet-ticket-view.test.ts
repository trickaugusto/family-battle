import { describe, expect, it } from "vitest";

import { buildBetTicket, optionLabel } from "../../lib/ui/bet-ticket-view";
import type { MyBet } from "../../lib/server/read/me";
import type { OddsMarket, OddsOption } from "../../lib/server/read/odds";

function option(partial: Partial<OddsOption> & { optionId: string }): OddsOption {
  return {
    dishId: null,
    dishNumber: null,
    key: null,
    stakedTotal: 10,
    realStaked: 0,
    boosted: false,
    driftPct: 0,
    ...partial,
  };
}

function market(partial: Partial<OddsMarket> & { marketId: string; options: OddsOption[] }): OddsMarket {
  return {
    kind: "leader",
    stage: "qualif",
    slots: 1,
    ...partial,
  };
}

function bet(partial: Partial<MyBet> & { marketId: string; optionId: string }): MyBet {
  return {
    stake: 10,
    lockedOddBp: 26_100,
    payout: null,
    ...partial,
  };
}

describe("buildBetTicket", () => {
  it("should map a bet to its market and option labels", () => {
    const markets = [market({ marketId: "m1", kind: "leader", options: [option({ optionId: "o1", dishNumber: 3 })] })];
    const bets = [bet({ marketId: "m1", optionId: "o1", stake: 20, lockedOddBp: 26_100 })];
    const rows = buildBetTicket(bets, markets);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.marketLabel).toBe("Líder");
    expect(rows[0]!.optionLabel).toBe("#3");
  });

  it("should format the locked odd and compute the payout from stake and odd", () => {
    const markets = [market({ marketId: "m1", kind: "leader", options: [option({ optionId: "o1", dishNumber: 3 })] })];
    const bets = [bet({ marketId: "m1", optionId: "o1", stake: 20, lockedOddBp: 26_100 })];
    const rows = buildBetTicket(bets, markets);
    expect(rows[0]!.oddText).toBe("2,61x");
    expect(rows[0]!.payout).toBe(52); // floor(20 * 26100 / 10000)
  });

  it("should label a keyed option as Apertada or Lavada", () => {
    const markets = [
      market({
        marketId: "m1",
        kind: "margin",
        options: [option({ optionId: "o1", key: "tight" }), option({ optionId: "o2", key: "blowout" })],
      }),
    ];
    const tight = buildBetTicket([bet({ marketId: "m1", optionId: "o1" })], markets);
    const blow = buildBetTicket([bet({ marketId: "m1", optionId: "o2" })], markets);
    expect(tight[0]!.optionLabel).toBe("Apertada");
    expect(blow[0]!.optionLabel).toBe("Lavada");
  });

  it("should skip a bet whose market is not in the current stage", () => {
    const markets = [market({ marketId: "m1", kind: "leader", options: [option({ optionId: "o1", dishNumber: 3 })] })];
    const bets = [bet({ marketId: "gone", optionId: "x" })];
    expect(buildBetTicket(bets, markets)).toHaveLength(0);
  });
});

describe("optionLabel", () => {
  it("should label a keyed option and a dish-numbered option", () => {
    expect(optionLabel({ key: "tight", dishNumber: null })).toBe("Apertada");
    expect(optionLabel({ key: null, dishNumber: 2 })).toBe("#2");
  });
});
