import { describe, expect, it } from "vitest";

import { QUERY_KEYS, queryKeysForTopic, type RealtimeTopic } from "../../lib/realtime/topics";

describe("queryKeysForTopic", () => {
  it("should invalidate every day query on a phase change", () => {
    expect(queryKeysForTopic("phase").sort()).toEqual([...QUERY_KEYS].sort());
  });

  it("should invalidate odds and my tickets when a bet is placed", () => {
    expect(queryKeysForTopic("bets").sort()).toEqual(["me", "odds"]);
  });

  it("should invalidate only the wallet on a wallet event", () => {
    expect(queryKeysForTopic("wallet")).toEqual(["wallet"]);
  });

  it("should refresh the vote progress and the tasting screen on a votes event", () => {
    expect(queryKeysForTopic("votes").sort()).toEqual(["tasting", "votes"]);
  });

  it("should refresh the auctioneer's buyer list when someone joins", () => {
    expect(queryKeysForTopic("people").sort()).toEqual(["auction", "checkin"]);
  });

  it("should map the auction topic to auction, showcase, gifts and wallet", () => {
    expect(queryKeysForTopic("auction").sort()).toEqual(["auction", "closing", "gifts", "showcase", "wallet"]);
  });

  it("should reload the sponsors query on a sponsors notice", () => {
    expect(queryKeysForTopic("sponsors")).toEqual(["sponsors", "closing"]);
  });

  it("should reload the closing query when a sale or a trophy setting changes", () => {
    expect(queryKeysForTopic("auction")).toContain("closing");
    expect(queryKeysForTopic("sponsors")).toContain("closing");
  });

  it("should reload the closing query on a phase notice", () => {
    expect(queryKeysForTopic("phase")).toContain("closing");
  });

  it("should map every topic to known queries only", () => {
    const topics: RealtimeTopic[] = ["phase", "bets", "wallet", "votes", "people", "auction", "sponsors"];
    for (const t of topics) {
      for (const key of queryKeysForTopic(t)) expect(QUERY_KEYS).toContain(key);
    }
  });
});
