import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { buyListing } from "../../../lib/server/auction/buy";
import { setListing } from "../../../lib/server/auction/listing";
import { addPerson, addSoldItem, balanceOf, items, ledgerSum, seedAuctionEvent, type Person } from "./fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

function buy(p: Person, itemId: string, expectedPrice: number, key = randomUUID()) {
  return buyListing({ authUid: p.authUid, itemId, expectedPrice, idempotencyKey: key });
}

describe("buyListing", () => {
  it("should move coins from buyer to seller and transfer ownership", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });

    expect(await buy(ana, item, 80)).toEqual({ ok: true, balance: 120 });
    expect(await balanceOf(ana.id)).toBe(120);
    expect(await balanceOf(pedro.id)).toBe(130);
    expect(await ledgerSum(ana.id)).toBe(120);
    expect(await ledgerSum(pedro.id)).toBe(130);
    expect((await items(env))[0]).toMatchObject({ owner_id: ana.id, listed_price: null, buyer_id: pedro.id });
    const resales = await queryTestDb<{ seller_id: string; buyer_id: string; price: number }>(
      `select seller_id, buyer_id, price from resales where item_id = '${item}'`,
    );
    expect(resales).toEqual([{ seller_id: pedro.id, buyer_id: ana.id, price: 80 }]);
  });

  it("should return the new price when it changed and record nothing", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    await setListing({ authUid: pedro.authUid, itemId: item, price: 95 });

    expect(await buy(ana, item, 80)).toEqual({ ok: false, reason: "price_changed", price: 95 });
    expect(await balanceOf(ana.id)).toBe(200);
    expect((await items(env))[0]!.owner_id).toBe(pedro.id);
  });

  it("should let only one of two concurrent buyers win", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const bia = await addPerson(env, "Bia", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });

    const results = await Promise.all([buy(ana, item, 80), buy(bia, item, 80)]);
    const wins = results.filter((r) => r.ok);
    const losses = results.filter((r) => !r.ok);
    expect(wins).toHaveLength(1);
    expect(losses).toEqual([{ ok: false, reason: "not_listed" }]);
    const total = (await balanceOf(pedro.id)) + (await balanceOf(ana.id)) + (await balanceOf(bia.id));
    expect(total).toBe(450);
    expect(await balanceOf(pedro.id)).toBe(130);
    expect(await queryTestDb("select 1 from resales")).toHaveLength(1);
  });

  it("should refuse buying your own gift", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    expect(await buy(pedro, item, 80)).toEqual({ ok: false, reason: "own_item" });
    expect(await balanceOf(pedro.id)).toBe(200);
  });

  it("should refuse without balance", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 79);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    expect(await buy(ana, item, 80)).toEqual({ ok: false, reason: "insufficient_balance" });
    expect(await balanceOf(ana.id)).toBe(79);
    expect(await balanceOf(pedro.id)).toBe(50);
  });

  it("should let the new owner resell it", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    await buy(ana, item, 80);
    expect(await setListing({ authUid: ana.authUid, itemId: item, price: 100 })).toEqual({ ok: true });
    expect(await buy(pedro, item, 100)).toEqual({ ok: true, balance: 30 });
    expect(await balanceOf(ana.id)).toBe(220);
    expect((await items(env))[0]!.owner_id).toBe(pedro.id);
  });

  it("should replay the same key without charging twice", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    const key = randomUUID();
    const first = await buy(ana, item, 80, key);
    expect(await buy(ana, item, 80, key)).toEqual(first);
    expect(await balanceOf(ana.id)).toBe(120);
  });

  it("should refuse outside the auction phase", async () => {
    const env = await seedAuctionEvent("closed");
    const pedro = await addPerson(env, "Pedro", "guest", 50);
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    expect(await buy(ana, item, 80)).toEqual({ ok: false, reason: "wrong_phase" });
  });
});
