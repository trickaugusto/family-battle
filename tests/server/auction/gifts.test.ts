import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDb, testSql } from "../../db/helpers";
import {
  addGift,
  MAX_GIFTS,
  randomizeStartBids,
  removeLastGift,
  stepGiftStartBid,
} from "../../../lib/server/auction/gifts";
import { addItems, addPerson, items, seedAuctionEvent, setPhase } from "./fixtures";

const IN_RANGE = [10, 15, 20, 25, 30];

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("addGift", () => {
  it("should add numbered gifts with in-range start bids from setup", async () => {
    const env = await seedAuctionEvent("setup");
    for (let i = 0; i < 5; i++) expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    const rows = await items(env);
    expect(rows.map((r) => r.number)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.every((r) => IN_RANGE.includes(r.start_bid))).toBe(true);
    expect(rows.every((r) => r.status === "queued")).toBe(true);
  });

  it("should allow editing gifts in any phase before the auction", async () => {
    const env = await seedAuctionEvent("checkin");
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    await setPhase(env, "tasting");
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    await setPhase(env, "grand_reveal");
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    expect(await randomizeStartBids({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    expect(await removeLastGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    expect((await items(env)).map((r) => r.number)).toEqual([1, 2]);
  });

  it("should append a gift at the end of the queue during the auction", async () => {
    const env = await seedAuctionEvent("auction");
    await addItems(env, 3);
    await testSql`update auction_items set queue_pos = 7 where game_id = ${env.auctionId} and number = 2`;
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    const added = (await items(env)).find((r) => r.number === 4)!;
    expect(added.queue_pos).toBe(8);
    expect(added.status).toBe("queued");
    expect(IN_RANGE).toContain(added.start_bid);
  });

  it("should refuse more than 60 gifts", async () => {
    const env = await seedAuctionEvent("setup");
    await addItems(env, MAX_GIFTS);
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: false, reason: "limit" });
    expect(await items(env)).toHaveLength(60);
  });
});

describe("removeLastGift", () => {
  it("should remove only the highest number", async () => {
    const env = await seedAuctionEvent("setup");
    await addItems(env, 3);
    expect(await removeLastGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    expect((await items(env)).map((r) => r.number)).toEqual([1, 2]);
  });

  it("should report empty when there is nothing to remove", async () => {
    const env = await seedAuctionEvent("setup");
    expect(await removeLastGift({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: false, reason: "empty" });
  });
});

describe("randomizeStartBids", () => {
  it("should randomize every start bid inside the range", async () => {
    const env = await seedAuctionEvent("setup");
    await addItems(env, 40, 10);
    expect(await randomizeStartBids({ adminAuthUid: env.adminAuthUid })).toEqual({ ok: true });
    const bids = (await items(env)).map((r) => r.start_bid);
    expect(bids.every((b) => IN_RANGE.includes(b))).toBe(true);
    // 40 sorteios todos em 10 teria probabilidade (1/5)^40: o sorteio rodou.
    expect(new Set(bids).size).toBeGreaterThan(1);
  });
});

describe("stepGiftStartBid", () => {
  it("should saturate the manual step at the range edges", async () => {
    const env = await seedAuctionEvent("setup");
    const low = (await addItems(env, 1, 10))[0]!;
    await testSql`insert into auction_items (game_id, number, queue_pos, start_bid) values (${env.auctionId}, 2, 2, 30)`;
    const top = (await items(env)).find((r) => r.number === 2)!.id;

    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: low, delta: -1 })).toEqual({ ok: true });
    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: top, delta: 1 })).toEqual({ ok: true });
    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: low, delta: 1 })).toEqual({ ok: true });
    const rows = await items(env);
    expect(rows.map((r) => r.start_bid)).toEqual([15, 30]);
  });

  it("should refuse a gift from another event", async () => {
    const env = await seedAuctionEvent("setup");
    const other = await seedAuctionEvent("setup");
    const [foreign] = await addItems(other, 1);
    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: foreign!, delta: 1 })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});

describe("gift edits after the auction starts", () => {
  it("should refuse removing, randomizing and stepping during the auction", async () => {
    const env = await seedAuctionEvent("auction");
    const [first] = await addItems(env, 2);
    const wrong = { ok: false, reason: "wrong_phase" };
    expect(await removeLastGift({ adminAuthUid: env.adminAuthUid })).toEqual(wrong);
    expect(await randomizeStartBids({ adminAuthUid: env.adminAuthUid })).toEqual(wrong);
    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: first!, delta: 1 })).toEqual(wrong);
    expect((await items(env)).map((r) => r.start_bid)).toEqual([10, 10]);
  });

  it("should refuse any edit once closed", async () => {
    const env = await seedAuctionEvent("closed");
    const [first] = await addItems(env, 1);
    const wrong = { ok: false, reason: "wrong_phase" };
    expect(await addGift({ adminAuthUid: env.adminAuthUid })).toEqual(wrong);
    expect(await removeLastGift({ adminAuthUid: env.adminAuthUid })).toEqual(wrong);
    expect(await randomizeStartBids({ adminAuthUid: env.adminAuthUid })).toEqual(wrong);
    expect(await stepGiftStartBid({ adminAuthUid: env.adminAuthUid, itemId: first!, delta: 1 })).toEqual(wrong);
    expect(await items(env)).toHaveLength(1);
  });
});

describe("gift permissions", () => {
  it("should refuse a non-admin", async () => {
    const env = await seedAuctionEvent("setup");
    const guest = await addPerson(env, "Lu");
    expect(await addGift({ adminAuthUid: guest.authUid })).toEqual({ ok: false, reason: "forbidden" });
    expect(await items(env)).toHaveLength(0);
  });
});
