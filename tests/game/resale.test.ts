import { describe, expect, it } from "vitest";

import {
  resaleCredits,
  validateListing,
  validatePurchase,
  walletLockOrder,
  type ListingInput,
  type PurchaseInput,
} from "../../lib/game/resale";

const listing: ListingInput = { actorId: "ana", ownerId: "ana", openedName: "Caneca", phase: "auction", price: 80 };
const purchase: PurchaseInput = {
  buyerId: "bia",
  ownerId: "ana",
  listedPrice: 80,
  expectedPrice: 80,
  buyerBalance: 100,
  phase: "auction",
};

describe("validateListing", () => {
  it("should only let the owner list a registered gift during the auction", () => {
    expect(validateListing(listing)).toBeNull();
    expect(validateListing({ ...listing, actorId: "bia" })).toBe("not_owner");
    expect(validateListing({ ...listing, openedName: null })).toBe("not_registered");
    expect(validateListing({ ...listing, phase: "closed" })).toBe("wrong_phase");
  });

  it("should treat a whitespace-only name as not registered", () => {
    expect(validateListing({ ...listing, openedName: "   " })).toBe("not_registered");
  });

  it("should reject a listing price below 10 or not an integer", () => {
    for (const price of [9, 10.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validateListing({ ...listing, price })).toBe("invalid_price");
    }
    expect(validateListing({ ...listing, price: 10 })).toBeNull();
  });
});

describe("validatePurchase", () => {
  it("should accept a valid purchase", () => {
    expect(validatePurchase(purchase)).toBeNull();
  });

  it("should answer not_listed for a gift that was just sold", () => {
    expect(validatePurchase({ ...purchase, listedPrice: null })).toBe("not_listed");
  });

  it("should reject buying your own gift", () => {
    expect(validatePurchase({ ...purchase, buyerId: "ana" })).toBe("own_item");
  });

  it("should ask for reconfirmation when the price changed", () => {
    expect(validatePurchase({ ...purchase, listedPrice: 90 })).toBe("price_changed");
    expect(validatePurchase({ ...purchase, listedPrice: 70 })).toBe("price_changed");
  });

  it("should reject a purchase above the buyer's balance", () => {
    expect(validatePurchase({ ...purchase, buyerBalance: 79 })).toBe("insufficient_balance");
  });

  it("should reject a purchase outside the auction", () => {
    expect(validatePurchase({ ...purchase, phase: "closed" })).toBe("wrong_phase");
  });
});

describe("resaleCredits", () => {
  it("should move the same amount from buyer to seller", () => {
    expect(resaleCredits({ buyerId: "bia", sellerId: "ana", price: 80 })).toEqual([
      { participantId: "bia", amount: -80, reason: "resale_buy" },
      { participantId: "ana", amount: 80, reason: "resale_sell" },
    ]);
  });
});

describe("walletLockOrder", () => {
  it("should lock wallets in id order regardless of who buys", () => {
    expect(walletLockOrder("b-id", "a-id")).toEqual(["a-id", "b-id"]);
    expect(walletLockOrder("a-id", "b-id")).toEqual(["a-id", "b-id"]);
  });
});
