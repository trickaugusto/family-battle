import { describe, expect, it } from "vitest";

import type { AuctionResale, AuctionSale, RankingRow } from "../../lib/server/read/auction";
import { blockPosition, richestRows, salesFeed, upcomingLabels } from "../../lib/ui/tv/auction-view";

function sale(number: number, atMs: number, overrides: Partial<AuctionSale> = {}): AuctionSale {
  return {
    itemId: `i${number}`,
    number,
    buyerId: `b${number}`,
    buyerName: `Buyer ${number}`,
    price: 10 * number,
    soldAtMs: atMs,
    toMe: false,
    toAdmin: false,
    ...overrides,
  };
}

function resale(number: number, atMs: number, overrides: Partial<AuctionResale> = {}): AuctionResale {
  return {
    itemId: `r${number}`,
    number,
    name: null,
    sellerName: `Seller ${number}`,
    buyerName: `Buyer ${number}`,
    price: 5 * number,
    atMs,
    ...overrides,
  };
}

describe("blockPosition", () => {
  it("should describe the position of the gift on the block", () => {
    expect(
      blockPosition({ total: 24, queued: 18, sold: 5, removed: 1, unsold: 0 }),
    ).toBe("presente 7 de 24");
  });

  it("should cap the position at the total when the queue is empty", () => {
    expect(
      blockPosition({ total: 24, queued: 0, sold: 23, removed: 1, unsold: 0 }),
    ).toBe("presente 24 de 24");
  });
});

describe("salesFeed", () => {
  it("should merge sales and resales newest first", () => {
    const sales: AuctionSale[] = [sale(1, 1000), sale(3, 3000)];
    const resales: AuctionResale[] = [resale(2, 2000, { name: "Caneca de rena" })];
    const feed = salesFeed(sales, resales);

    expect(feed.map((e) => e.item)).toEqual(["Presente nº 3", "Caneca de rena", "Presente nº 1"]);
    expect(feed[0]!.tag).toBe("VENDA");
    expect(feed[1]!.tag).toBe("REVENDA");
    expect(feed[1]!.buyer).toBe("Buyer 2 comprou de Seller 2");
  });

  it("should tag a sale to the admin as a house sale", () => {
    const feed = salesFeed([sale(5, 1000, { buyerName: "Admin", toAdmin: true })], []);
    expect(feed[0]!.tag).toBe("CASA");
    expect(feed[0]!.buyer).toBe("Admin");
    expect(feed[0]!.price).toBe("50");
  });

  it("should cap the feed with the limit", () => {
    const sales = [sale(1, 1000), sale(2, 2000), sale(3, 3000), sale(4, 4000)];
    expect(salesFeed(sales, [], 2)).toHaveLength(2);
  });
});

describe("upcomingLabels", () => {
  it("should label the next gifts in the queue", () => {
    expect(
      upcomingLabels([
        { itemId: "a", number: 8 },
        { itemId: "b", number: 9 },
      ]),
    ).toEqual(["Presente nº 8", "Presente nº 9"]);
  });
});

describe("richestRows", () => {
  const ranking: RankingRow[] = [
    { participantId: "p1", name: "Tia Lu", balance: 612 },
    { participantId: "p2", name: "Prima Bia", balance: 488 },
    { participantId: "p3", name: "Vô Zé", balance: 401 },
    { participantId: "p4", name: "Tio Rafa", balance: 300 },
  ];

  it("should cap the richest list", () => {
    const rows = richestRows(ranking, 3);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ rank: 1, name: "Tia Lu", coins: "612" });
    expect(rows[2]!.name).toBe("Vô Zé");
  });
});
