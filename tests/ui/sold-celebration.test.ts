import { describe, expect, it } from "vitest";

import { celebrationCopy, CELEBRATION_WINDOW_MS, shouldCelebrate } from "../../lib/ui/sold-celebration";
import type { AuctionSale } from "../../lib/server/read/auction";

const NOW = 1_700_000_000_000;

const sale = (patch: Partial<AuctionSale> = {}): AuctionSale => ({
  itemId: "item-7",
  number: 7,
  buyerId: "ana",
  buyerName: "Tia Ana",
  price: 80,
  soldAtMs: NOW - 2_000,
  toMe: false,
  toAdmin: false,
  ...patch,
});

describe("shouldCelebrate", () => {
  it("should celebrate a fresh unseen sale", () => {
    expect(shouldCelebrate(sale(), new Set(), NOW)).toBe(true);
  });

  it("should not replay a sale already seen", () => {
    expect(shouldCelebrate(sale(), new Set(["item-7"]), NOW)).toBe(false);
  });

  it("should not celebrate a sale older than 15 seconds", () => {
    expect(CELEBRATION_WINDOW_MS).toBe(15_000);
    expect(shouldCelebrate(sale({ soldAtMs: NOW - 15_000 }), new Set(), NOW)).toBe(false);
    expect(shouldCelebrate(sale({ soldAtMs: NOW - 14_999 }), new Set(), NOW)).toBe(true);
  });

  it("should not celebrate when there is no sale", () => {
    expect(shouldCelebrate(null, new Set(), NOW)).toBe(false);
  });
});

describe("celebrationCopy", () => {
  it("should address the buyer when the gift is theirs", () => {
    expect(celebrationCopy(sale({ toMe: true }))).toEqual({ headline: "VENDIDO!", sub: "Presente nº 7 é seu por 80!" });
  });

  it("should name the buyer for everyone else", () => {
    expect(celebrationCopy(sale())).toEqual({ headline: "VENDIDO!", sub: "Presente nº 7 pra Tia Ana por 80" });
  });
});
