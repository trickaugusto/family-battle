import { describe, expect, it } from "vitest";

import type { AuctionPass, AuctionRead, AuctionResale, AuctionSale, RankingRow } from "../../lib/server/read/auction";
import {
  blockPosition,
  latestTransactions,
  richestRows,
  salesFeed,
  tvAuctionMoment,
  upcomingLabels,
} from "../../lib/ui/tv/auction-view";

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

  it("should keep up to twenty rows by default", () => {
    const sales = Array.from({ length: 25 }, (_, i) => sale(i + 1, (i + 1) * 1000));
    const feed = salesFeed(sales, []);
    expect(feed).toHaveLength(20);
    expect(feed[0]!.item).toBe("Presente nº 25");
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

function pass(number: number, atMs: number, overrides: Partial<AuctionPass> = {}): AuctionPass {
  return { itemId: `i${number}`, number, passCount: 1, removed: false, passedAtMs: atMs, ...overrides };
}

function read(over: Partial<AuctionRead>): Pick<AuctionRead, "lastSale" | "lastPass" | "recentSales" | "serverNowMs"> {
  return { lastSale: null, lastPass: null, recentSales: [], serverNowMs: 10_000, ...over };
}

describe("tvAuctionMoment", () => {
  it("should not replay the moments that already happened on the first read", () => {
    const first = read({ lastSale: sale(3, 9_000), recentSales: [sale(3, 9_000)] });
    const result = tvAuctionMoment(first, null);
    expect(result.moment).toBeNull();
    expect(result.seen.has("i3")).toBe(true);
  });

  it("should play a new sale that lands after the first read", () => {
    const base = read({ lastSale: sale(3, 9_000), recentSales: [sale(3, 9_000)] });
    const seeded = tvAuctionMoment(base, null).seen;
    const next = read({
      lastSale: sale(4, 9_900),
      recentSales: [sale(4, 9_900), sale(3, 9_000)],
      serverNowMs: 10_000,
    });
    const result = tvAuctionMoment(next, seeded);
    expect(result.moment?.kind).toBe("sold");
    expect(result.moment?.key).toBe("i4");
    expect(result.seen.has("i4")).toBe(true);
  });

  it("should play a new pass that lands after the first read", () => {
    const base = read({ lastSale: sale(3, 9_000), recentSales: [sale(3, 9_000)] });
    const seeded = tvAuctionMoment(base, null).seen;
    const next = read({ lastSale: sale(3, 9_000), lastPass: pass(5, 9_950), serverNowMs: 10_000 });
    const result = tvAuctionMoment(next, seeded);
    expect(result.moment?.kind).toBe("pass");
    expect(result.seen.has("pass:i5:1")).toBe(true);
  });

  it("should play each moment only once", () => {
    const base = read({});
    const seeded = tvAuctionMoment(base, null).seen;
    const withSale = read({ lastSale: sale(4, 9_900), serverNowMs: 10_000 });
    const afterPlay = tvAuctionMoment(withSale, seeded);
    expect(afterPlay.moment?.key).toBe("i4");
    const again = tvAuctionMoment(withSale, afterPlay.seen);
    expect(again.moment).toBeNull();
  });

  it("should not replay a stale sale beyond the window", () => {
    const base = read({});
    const seeded = tvAuctionMoment(base, null).seen;
    const stale = read({ lastSale: sale(4, 1_000), serverNowMs: 100_000 });
    const result = tvAuctionMoment(stale, seeded);
    expect(result.moment).toBeNull();
  });
});

describe("latestTransactions", () => {
  it("should show the newest transactions and count the rest", () => {
    const sales = [1, 2, 3, 4, 5, 6, 7].map((n) => sale(n, n * 1000));
    const { rows, extra } = latestTransactions(sales, [], 5);
    expect(rows.map((r) => r.item)).toEqual([
      "Presente nº 7",
      "Presente nº 6",
      "Presente nº 5",
      "Presente nº 4",
      "Presente nº 3",
    ]);
    expect(extra).toBe(2);
  });

  it("should have no extra when everything fits", () => {
    const { rows, extra } = latestTransactions([sale(1, 1000)], [resale(2, 2000)], 5);
    expect(rows).toHaveLength(2);
    expect(extra).toBe(0);
  });
});
