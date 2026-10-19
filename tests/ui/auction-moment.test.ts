import { describe, expect, it } from "vitest";

import {
  initialSeenKeys,
  latestMoment,
  momentAnnouncement,
  momentVibration,
  nextMoment,
  passCopy,
  passSeenKey,
} from "../../lib/ui/auction-moment";
import type { AuctionPass, AuctionSale } from "../../lib/server/read/auction";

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

const pass = (patch: Partial<AuctionPass> = {}): AuctionPass => ({
  itemId: "item-3",
  number: 3,
  passCount: 1,
  removed: false,
  passedAtMs: NOW - 1_000,
  ...patch,
});

const read = (lastSale: AuctionSale | null, lastPass: AuctionPass | null) => ({
  lastSale,
  lastPass,
  serverNowMs: NOW,
});

describe("nextMoment", () => {
  it("should celebrate a fresh pass", () => {
    expect(nextMoment(read(null, pass()), new Set())).toMatchObject({ kind: "pass", key: "pass:item-3:1" });
  });

  it("should not replay a pass already seen", () => {
    expect(nextMoment(read(null, pass()), new Set([passSeenKey(pass())]))).toBeNull();
  });

  it("should play the second pass of the same gift", () => {
    const second = pass({ passCount: 2, removed: true });
    expect(nextMoment(read(null, second), new Set(["pass:item-3:1"]))).toMatchObject({
      kind: "pass",
      key: "pass:item-3:2",
    });
  });

  it("should not play a pass older than 15 seconds", () => {
    expect(nextMoment(read(null, pass({ passedAtMs: NOW - 15_000 })), new Set())).toBeNull();
    expect(nextMoment(read(null, pass({ passedAtMs: NOW - 14_999 })), new Set())).not.toBeNull();
  });

  it("should keep celebrating a fresh unseen sale", () => {
    expect(nextMoment(read(sale(), null), new Set())).toMatchObject({ kind: "sold", key: "item-7" });
    expect(nextMoment(read(sale(), null), new Set(["item-7"]))).toBeNull();
  });
});

describe("latestMoment", () => {
  it("should prefer the most recent event", () => {
    expect(latestMoment(sale({ soldAtMs: NOW - 5_000 }), pass({ passedAtMs: NOW - 1_000 }))?.kind).toBe("pass");
    expect(latestMoment(sale({ soldAtMs: NOW - 1_000 }), pass({ passedAtMs: NOW - 5_000 }))?.kind).toBe("sold");
  });

  it("should prefer the sale on a tie and return null with nothing", () => {
    expect(latestMoment(sale({ soldAtMs: NOW }), pass({ passedAtMs: NOW }))?.kind).toBe("sold");
    expect(latestMoment(null, null)).toBeNull();
  });
});

describe("initialSeenKeys", () => {
  it("should mark recent sales and the last pass as seen on first load", () => {
    const keys = initialSeenKeys({ recentSales: [sale(), sale({ itemId: "item-2" })], lastPass: pass() });
    expect(keys).toEqual(["item-7", "item-2", "pass:item-3:1"]);
    expect(initialSeenKeys({ recentSales: [], lastPass: null })).toEqual([]);
  });
});

describe("passCopy", () => {
  it("should say the gift goes back to the end of the queue on the first pass", () => {
    expect(passCopy(pass())).toEqual({ headline: "SEM LANCE...", sub: "Presente nº 3 volta pro fim da fila" });
  });

  it("should say the gift left the auction once removed", () => {
    expect(passCopy(pass({ passCount: 2, removed: true }))).toEqual({
      headline: "SEM LANCE...",
      sub: "Presente nº 3 saiu do leilão",
    });
  });
});

describe("momentAnnouncement", () => {
  it("should announce both moments", () => {
    expect(momentAnnouncement({ kind: "sold", key: "item-7", atMs: NOW, sale: sale() })).toBe(
      "VENDIDO! Presente nº 7 pra Tia Ana por 80",
    );
    expect(momentAnnouncement({ kind: "pass", key: "pass:item-3:1", atMs: NOW, pass: pass() })).toBe(
      "Sem lance. Presente nº 3 volta pro fim da fila",
    );
  });
});

describe("momentVibration", () => {
  it("should keep the sold pattern and vibrate weakly on a pass", () => {
    expect(momentVibration("sold")).toEqual([60, 40, 160]);
    expect(momentVibration("pass")).toEqual([30]);
  });
});
