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

  it("should invalidate only the vote progress on a votes event", () => {
    expect(queryKeysForTopic("votes")).toEqual(["votes"]);
  });

  it("should ignore topics with no day query to refresh", () => {
    const idle: RealtimeTopic[] = ["auction", "sponsors", "people"];
    for (const t of idle) expect(queryKeysForTopic(t)).toEqual([]);
  });
});
