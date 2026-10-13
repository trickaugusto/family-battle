import { describe, expect, it } from "vitest";

import { createAuctionItems, passItem, saleCredit, validateSale } from "../../lib/game/auction";
import { createRng } from "../../lib/game/rng";

describe("createAuctionItems", () => {
  it("should number items 1..n and shuffle the queue reproducibly", () => {
    const items = createAuctionItems(25, 10, createRng(8));
    expect(items.map((i) => i.number)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(items.map((i) => i.queuePos).sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(items).toEqual(createAuctionItems(25, 10, createRng(8)));
    expect(items.map((i) => i.queuePos)).not.toEqual(items.map((i) => i.number));
  });

  it("should reject an invalid count or a start bid below 10", () => {
    expect(() => createAuctionItems(0, 10, createRng(1))).toThrow(RangeError);
    expect(() => createAuctionItems(2.5, 10, createRng(1))).toThrow(RangeError);
    expect(() => createAuctionItems(5, 9, createRng(1))).toThrow(RangeError);
  });
});

describe("validateSale", () => {
  it("should reject a price below max(startBid, 10) or above the balance", () => {
    expect(validateSale({ price: 19, startBid: 20, buyerBalance: 100 })).toBe("below_min_bid");
    expect(validateSale({ price: 20, startBid: 20, buyerBalance: 100 })).toBeNull();
    expect(validateSale({ price: 101, startBid: 20, buyerBalance: 100 })).toBe("insufficient_balance");
    expect(validateSale({ price: 100, startBid: 20, buyerBalance: 100 })).toBeNull();
  });

  it("should reject non-integer, NaN or infinite prices", () => {
    for (const price of [10.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validateSale({ price, startBid: 10, buyerBalance: 1_000 })).toBe("invalid_price");
    }
  });
});

describe("passItem", () => {
  it("should send an item to the end of the queue on the first pass and remove it on the second", () => {
    expect(passItem({ passCount: 0, maxQueuePos: 25 })).toEqual({ passCount: 1, status: "queued", queuePos: 26 });
    expect(passItem({ passCount: 1, maxQueuePos: 30 })).toEqual({ passCount: 2, status: "removed", queuePos: null });
  });
});

describe("saleCredit", () => {
  it("should debit the buyer with auction_buy", () => {
    expect(saleCredit("ana", 80)).toEqual({ participantId: "ana", amount: -80, reason: "auction_buy" });
  });
});
