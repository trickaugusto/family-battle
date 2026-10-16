import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { resetDb, testSql } from "../../db/helpers";
import { sellItem } from "../../../lib/server/auction/sale";
import {
  addItems,
  addPerson,
  balanceOf,
  items,
  ledgerSum,
  NOW,
  seedAuctionEvent,
  setPhase,
  type AuctionEnv,
} from "./fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

function sell(env: AuctionEnv, itemId: string, buyerId: string, price: number, key = randomUUID()) {
  return sellItem({ adminAuthUid: env.adminAuthUid, itemId, buyerId, price, idempotencyKey: key, nowMs: NOW });
}

describe("sellItem", () => {
  it("should sell the current gift and debit the buyer", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [first] = await addItems(env, 3);

    expect(await sell(env, first!, ana.id, 80)).toEqual({ ok: true, balance: 120 });
    expect(await balanceOf(ana.id)).toBe(120);
    const row = (await items(env)).find((r) => r.id === first)!;
    expect(row).toMatchObject({ status: "sold", buyer_id: ana.id, owner_id: ana.id, price: 80 });
    expect(row.sold_at?.getTime()).toBe(NOW);
  });

  it("should allow the admin to buy", async () => {
    const env = await seedAuctionEvent("auction", 100);
    const [first] = await addItems(env, 1);
    expect(await sell(env, first!, env.adminId, 10)).toEqual({ ok: true, balance: 90 });
  });

  it("should refuse a price below the start bid", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [first] = await addItems(env, 1, 25);
    expect(await sell(env, first!, ana.id, 20)).toEqual({ ok: false, reason: "below_min_bid" });
    expect(await balanceOf(ana.id)).toBe(200);
  });

  it("should refuse and record nothing when the buyer lacks balance and return the balance", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 45);
    const [first] = await addItems(env, 1);
    expect(await sell(env, first!, ana.id, 80)).toEqual({ ok: false, reason: "insufficient_balance", balance: 45 });
    expect(await balanceOf(ana.id)).toBe(45);
    expect((await items(env))[0]).toMatchObject({ status: "queued", buyer_id: null, price: null });
  });

  it("should refuse a gift that is not the current one", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [, second] = await addItems(env, 2);
    expect(await sell(env, second!, ana.id, 20)).toEqual({ ok: false, reason: "not_current" });
    expect(await balanceOf(ana.id)).toBe(200);
  });

  it("should refuse a buyer from another event", async () => {
    const env = await seedAuctionEvent("auction");
    const other = await seedAuctionEvent("auction");
    const stranger = await addPerson(other, "Zé", "guest", 200);
    const [first] = await addItems(env, 1);
    expect(await sell(env, first!, stranger.id, 20)).toEqual({ ok: false, reason: "unknown_buyer" });
    expect(await balanceOf(stranger.id)).toBe(200);
  });

  it("should replay a double tap without charging twice", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [first] = await addItems(env, 2);
    const key = randomUUID();
    const [a, b] = await Promise.all([sell(env, first!, ana.id, 50, key), sell(env, first!, ana.id, 50, key)]);
    expect(a).toEqual({ ok: true, balance: 150 });
    expect(b).toEqual(a);
    expect(await balanceOf(ana.id)).toBe(150);
    // Um segundo "Vendido!" com chave nova no mesmo presente já não é o atual.
    expect(await sell(env, first!, ana.id, 50)).toEqual({ ok: false, reason: "not_current" });
    expect(await balanceOf(ana.id)).toBe(150);
  });

  it("should keep the wallet equal to the ledger sum", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const ids = await addItems(env, 3);
    for (const id of ids) await sell(env, id, ana.id, 30);
    expect(await balanceOf(ana.id)).toBe(110);
    expect(await ledgerSum(ana.id)).toBe(110);
  });

  it("should refuse outside the auction phase", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [first] = await addItems(env, 1);
    expect(await sell(env, first!, ana.id, 20)).toEqual({ ok: false, reason: "wrong_phase" });
    await setPhase(env, "closed");
    expect(await sell(env, first!, ana.id, 20)).toEqual({ ok: false, reason: "wrong_phase" });
  });

  it("should refuse a non-admin", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Tia Ana", "guest", 200);
    const [first] = await addItems(env, 1);
    const result = await sellItem({
      adminAuthUid: ana.authUid,
      itemId: first!,
      buyerId: ana.id,
      price: 20,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });
});
