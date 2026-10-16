import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDb, testSql } from "../../db/helpers";
import { setListing } from "../../../lib/server/auction/listing";
import { addPerson, addSoldItem, items, seedAuctionEvent, setPhase } from "./fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("setListing", () => {
  it("should refuse listing an unregistered gift", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id);
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: 80 })).toEqual({
      ok: false,
      reason: "not_registered",
    });
  });

  it("should let the owner change the price and delist", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca" });
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: 80 })).toEqual({ ok: true });
    expect((await items(env))[0]!.listed_price).toBe(80);
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: 60 })).toEqual({ ok: true });
    expect((await items(env))[0]!.listed_price).toBe(60);
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: null })).toEqual({ ok: true });
    expect((await items(env))[0]!.listed_price).toBeNull();
  });

  it("should refuse listing someone else's gift", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const ana = await addPerson(env, "Ana");
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    expect(await setListing({ authUid: ana.authUid, itemId: item, price: 10 })).toEqual({
      ok: false,
      reason: "not_owner",
    });
    expect(await setListing({ authUid: ana.authUid, itemId: item, price: null })).toEqual({
      ok: false,
      reason: "not_owner",
    });
    expect((await items(env))[0]!.listed_price).toBe(80);
  });

  it("should refuse listing outside the auction", async () => {
    const env = await seedAuctionEvent("closed");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca" });
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: 80 })).toEqual({
      ok: false,
      reason: "wrong_phase",
    });
    await setPhase(env, "grand_reveal");
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: null })).toEqual({
      ok: false,
      reason: "wrong_phase",
    });
  });

  it("should refuse a price below 10", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca" });
    expect(await setListing({ authUid: pedro.authUid, itemId: item, price: 5 })).toEqual({
      ok: false,
      reason: "invalid_price",
    });
  });

  it("should refuse a gift from another event", async () => {
    const env = await seedAuctionEvent("auction");
    const other = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const zé = await addPerson(other, "Zé");
    const foreign = await addSoldItem(other, 1, zé.id, { name: "Bule" });
    expect(await setListing({ authUid: pedro.authUid, itemId: foreign, price: 20 })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});
