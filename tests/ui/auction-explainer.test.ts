import { describe, expect, it } from "vitest";

import { AUCTION_EXPLAINER, showAuctionExplainer } from "../../lib/ui/auction-explainer";

describe("auction explainer", () => {
  it("should show only in the grand reveal", () => {
    expect(showAuctionExplainer("grand_reveal")).toBe(true);
    expect(showAuctionExplainer("final_betting")).toBe(false);
    expect(showAuctionExplainer("auction")).toBe(false);
  });

  it("should cover the five points of the auction dynamic", () => {
    expect(AUCTION_EXPLAINER.title).toBe("Explicar a dinâmica do leilão");
    expect(AUCTION_EXPLAINER.points).toHaveLength(5);
    const text = AUCTION_EXPLAINER.points.join(" ");
    for (const word of ["100 moedas", "mistério", "grito", "vitrine", "zeram"]) {
      expect(text).toContain(word);
    }
  });
});
