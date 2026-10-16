import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDb, testSql } from "../../db/helpers";
import { registerGift } from "../../../lib/server/auction/register";
import { addItems, addPerson, addSoldItem, items, seedAuctionEvent, setPhase } from "./fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("registerGift", () => {
  it("should let the owner register what the gift was", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id);
    expect(await registerGift({ authUid: pedro.authUid, itemId: item, name: "  Caneca   do Natal " })).toEqual({
      ok: true,
    });
    expect((await items(env))[0]!.opened_name).toBe("Caneca do Natal");
    // Também vale depois do encerramento (o registro aparece no fim da TV).
    await setPhase(env, "closed");
    expect(await registerGift({ authUid: pedro.authUid, itemId: item, name: "Caneca" })).toEqual({ ok: true });
  });

  it("should refuse registering someone else's gift", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const ana = await addPerson(env, "Ana");
    const item = await addSoldItem(env, 1, pedro.id);
    expect(await registerGift({ authUid: ana.authUid, itemId: item, name: "Caneca" })).toEqual({
      ok: false,
      reason: "not_owner",
    });
    expect((await items(env))[0]!.opened_name).toBeNull();
  });

  it("should refuse renaming while listed", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const item = await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80 });
    expect(await registerGift({ authUid: pedro.authUid, itemId: item, name: "Bule" })).toEqual({
      ok: false,
      reason: "listed",
    });
  });

  it("should refuse a gift that was not sold or before the auction", async () => {
    const env = await seedAuctionEvent("auction");
    const pedro = await addPerson(env, "Pedro");
    const [queued] = await addItems(env, 1);
    expect(await registerGift({ authUid: pedro.authUid, itemId: queued!, name: "X" })).toEqual({
      ok: false,
      reason: "not_sold",
    });
    const sold = await addSoldItem(env, 2, pedro.id);
    await setPhase(env, "grand_reveal");
    expect(await registerGift({ authUid: pedro.authUid, itemId: sold, name: "X" })).toEqual({
      ok: false,
      reason: "wrong_phase",
    });
  });
});
