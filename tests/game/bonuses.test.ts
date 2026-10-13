import { describe, expect, it } from "vitest";

import { lateJoinCredits, podiumCredits, transitionCredits } from "../../lib/game/bonuses";
import { DEFAULT_CONFIG } from "../../lib/game/config";
import type { Credit, Phase } from "../../lib/game/types";

const participants = [
  { id: "admin", role: "admin" as const },
  { id: "cook1", role: "cook" as const },
  { id: "cook2", role: "cook" as const },
  { id: "guest", role: "guest" as const },
];
const ctx = { participants, confirmedCookIds: ["cook1"] };
const total = (credits: Credit[], id: string) =>
  credits.filter((c) => c.participantId === id).reduce((s, c) => s + c.amount, 0);

describe("transitionCredits", () => {
  it("should give everyone 100 and the admin another 50 at checkin", () => {
    expect(transitionCredits("checkin", ctx, DEFAULT_CONFIG)).toEqual([
      { participantId: "admin", amount: 100, reason: "start" },
      { participantId: "cook1", amount: 100, reason: "start" },
      { participantId: "cook2", amount: 100, reason: "start" },
      { participantId: "guest", amount: 100, reason: "start" },
      { participantId: "admin", amount: 50, reason: "organize" },
    ]);
  });

  it("should give 50 only to cooks with a confirmed dish at tasting", () => {
    expect(transitionCredits("tasting", ctx, DEFAULT_CONFIG)).toEqual([
      { participantId: "cook1", amount: 50, reason: "cook" },
    ]);
  });

  it("should give everyone 100 when the auction starts", () => {
    const credits = transitionCredits("auction", ctx, DEFAULT_CONFIG);
    expect(credits).toHaveLength(4);
    expect(credits.every((c) => c.amount === 100 && c.reason === "auction_bonus")).toBe(true);
  });

  it("should give nothing on phases without collective bonuses", () => {
    const others: Phase[] = ["setup", "draw_open", "draw_closed", "qualif_betting", "qualif_revealed", "final_voting", "final_betting", "grand_reveal", "closed"];
    for (const p of others) expect(transitionCredits(p, ctx, DEFAULT_CONFIG)).toEqual([]);
  });

  it("should add up to 220 for a voting guest, 250 for the admin and 270 for a cook", () => {
    const vote = (id: string): Credit => ({ participantId: id, amount: DEFAULT_CONFIG.coins.vote, reason: "vote" });
    const all = [
      ...transitionCredits("checkin", ctx, DEFAULT_CONFIG),
      ...transitionCredits("tasting", ctx, DEFAULT_CONFIG),
      vote("guest"),
      vote("cook1"),
      ...transitionCredits("auction", ctx, DEFAULT_CONFIG),
    ];
    expect(total(all, "guest")).toBe(220);
    expect(total(all, "admin")).toBe(250);
    expect(total(all, "cook1")).toBe(270);
  });
});

describe("podiumCredits", () => {
  it("should pay the podium 500, 300 and 150", () => {
    expect(podiumCredits({ first: "a", second: "b", third: "c" }, DEFAULT_CONFIG)).toEqual([
      { participantId: "a", amount: 500, reason: "podium" },
      { participantId: "b", amount: 300, reason: "podium" },
      { participantId: "c", amount: 150, reason: "podium" },
    ]);
  });
});

describe("lateJoinCredits", () => {
  it("should give a late joiner nothing before checkin, 100 from checkin and 200 in the auction", () => {
    const sum = (p: Phase) => total(lateJoinCredits("new", p, DEFAULT_CONFIG), "new");
    expect(sum("draw_closed")).toBe(0);
    expect(sum("checkin")).toBe(100);
    expect(sum("final_betting")).toBe(100);
    expect(sum("auction")).toBe(200);
    expect(lateJoinCredits("new", "closed", DEFAULT_CONFIG).map((c) => c.reason)).toEqual(["start", "auction_bonus"]);
  });
});
