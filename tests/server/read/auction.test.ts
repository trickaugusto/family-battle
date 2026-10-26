import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { readAuction } from "../../../lib/server/read/auction";
import { readGifts } from "../../../lib/server/read/gifts";
import { readShowcase } from "../../../lib/server/read/showcase";
import { addItems, addPerson, addSoldItem, seedAuctionEvent } from "../auction/fixtures";
import { uploadMedia } from "../media/upload";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

async function codeOf(eventId: string): Promise<string> {
  const rows = await queryTestDb<{ code: string }>(`select code from events where id = '${eventId}'`);
  return rows[0]!.code;
}

describe("readAuction", () => {
  it("should list the next six gifts in the queue after the one on the block", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    await addItems(env, 9);
    await testSql`update auction_items set queue_pos = 10 - number where game_id = ${env.auctionId}`;
    await testSql`update auction_items set status = 'sold', buyer_id = ${me.id}, owner_id = ${me.id}, price = 20, sold_at = now()
      where game_id = ${env.auctionId} and number = 8`;
    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.current).toMatchObject({ number: 9 });
    expect(read!.upcoming.map((u) => u.number)).toEqual([7, 6, 5, 4, 3, 2]);
  });

  it("should list resales with seller, buyer and price, newest first", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    const bia = await addPerson(env, "Bia", "guest", 0);
    const a = await addSoldItem(env, 1, bia.id, { price: 30, name: "caneca" });
    const b = await addSoldItem(env, 2, me.id, { price: 40 });
    await testSql`insert into resales (item_id, seller_id, buyer_id, price, created_at) values
      (${a}, ${bia.id}, ${me.id}, 80, now() - interval '2 minutes'),
      (${b}, ${me.id}, ${bia.id}, 55, now())`;
    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.resales).toMatchObject([
      { itemId: b, number: 2, name: null, sellerName: "Tia Ana", buyerName: "Bia", price: 55 },
      { itemId: a, number: 1, name: "caneca", sellerName: "Bia", buyerName: "Tia Ana", price: 80 },
    ]);
    expect(typeof read!.resales[0]!.atMs).toBe("number");
  });

  it("should list up to twenty recent sales, newest first", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    for (let n = 1; n <= 22; n += 1) await addSoldItem(env, n, me.id, { price: 10 });
    await testSql`update auction_items set sold_at = now() - make_interval(secs => 100 - number) where game_id = ${env.auctionId}`;
    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.recentSales).toHaveLength(20);
    expect(read!.recentSales[0]!.number).toBe(22);
  });

  it("should keep both empty before the auction", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("grand_reveal");
    await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    await addItems(env, 4);
    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.upcoming).toEqual([]);
    expect(read!.resales).toEqual([]);
  });

  it("should expose the current gift and the last sale with toMe", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction", 300);
    const me = await addPerson(env, "Tia Ana", "guest", 150, await authUid(client));
    const bia = await addPerson(env, "Bia", "guest", 90);
    await addSoldItem(env, 1, bia.id, { price: 30 });
    await testSql`update auction_items set sold_at = now() - interval '1 minute' where game_id = ${env.auctionId}`;
    await addSoldItem(env, 2, me.id, { price: 80 });
    await testSql`insert into auction_items (game_id, number, queue_pos, start_bid) values
      (${env.auctionId}, 3, 9, 25), (${env.auctionId}, 4, 5, 15)`;

    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read).not.toBeNull();
    expect(read!.meId).toBe(me.id);
    expect(read!.current).toMatchObject({ number: 4, startBid: 15 });
    expect(read!.counts).toEqual({ total: 4, queued: 2, sold: 2, removed: 0, unsold: 0 });
    expect(read!.lastSale).toMatchObject({ number: 2, buyerName: "Tia Ana", price: 80, toMe: true, toAdmin: false });
    expect(read!.recentSales.map((s) => s.number)).toEqual([2, 1]);
    expect(read!.recentSales[1]).toMatchObject({ buyerName: "Bia", toMe: false });
    // D21: o organizador fica fora do "Mais ricos agora", mas pode comprar.
    expect(read!.ranking.map((r) => r.name)).toEqual(["Tia Ana", "Bia"]);
    expect(read!.buyers.map((r) => r.name)).toEqual(["Pat", "Tia Ana", "Bia"]);
    expect(typeof read!.serverNowMs).toBe("number");
  });

  it("should return an empty ranking before the auction", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("grand_reveal", 300);
    await addPerson(env, "Tia Ana", "guest", 150, await authUid(client));
    await addItems(env, 2);
    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.ranking).toEqual([]);
    expect(read!.lastSale).toBeNull();
    expect(read!.lastPass).toBeNull();
  });

  it("should expose the most recent pass with its count and removal", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    await addItems(env, 3);
    await testSql`update auction_items set pass_count = 1, passed_at = now() - interval '1 minute'
      where game_id = ${env.auctionId} and number = 1`;
    await testSql`update auction_items set status = 'removed', pass_count = 2, passed_at = now()
      where game_id = ${env.auctionId} and number = 2`;

    const read = await readAuction(client, await codeOf(env.eventId));
    expect(read!.lastPass).toMatchObject({ number: 2, passCount: 2, removed: true });
    expect(typeof read!.lastPass!.passedAtMs).toBe("number");
  });
});

describe("readShowcase", () => {
  it("should sign the photo of an opened gift for its owner and in the listing", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 150, await authUid(client));
    const item = await addSoldItem(env, 1, me.id, { name: "Caneca", listedPrice: 40 });
    const path = `${env.eventId}/gift/${item}.jpg`;
    await testSql`update auction_items set opened_photo_path = ${path} where id = ${item}`;
    await uploadMedia(path);
    const read = await readShowcase(client, await codeOf(env.eventId));
    expect(read!.mine[0]!.photoUrl).toContain("/storage/v1/object/sign/event-media/");
    expect(read!.listings[0]!.photoUrl).toContain("token=");
  });

  it("should leave the gift photo null while nobody uploaded it", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 150, await authUid(client));
    await addSoldItem(env, 1, me.id, { name: "Caneca" });
    const read = await readShowcase(client, await codeOf(env.eventId));
    expect(read!.mine[0]!.photoUrl).toBeNull();
  });

  it("should list only listed gifts and flag mine", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("auction");
    const me = await addPerson(env, "Tia Ana", "guest", 150, await authUid(client));
    const pedro = await addPerson(env, "Pedro");
    await addSoldItem(env, 1, pedro.id, { name: "Caneca", listedPrice: 80, price: 20 });
    await addSoldItem(env, 2, pedro.id, { name: "Bule", price: 15 });
    await addSoldItem(env, 3, me.id, { name: "Meia", listedPrice: 40, price: 25 });
    await addSoldItem(env, 4, me.id, { price: 10 });

    const read = await readShowcase(client, await codeOf(env.eventId));
    expect(read!.listings.map((l) => [l.number, l.name, l.ownerName, l.price, l.mine])).toEqual([
      [1, "Caneca", "Pedro", 80, false],
      [3, "Meia", "Tia Ana", 40, true],
    ]);
    expect(read!.mine).toEqual([
      expect.objectContaining({ number: 3, paid: 25, name: "Meia", listedPrice: 40 }),
      expect.objectContaining({ number: 4, paid: 10, name: null, listedPrice: null }),
    ]);
  });
});

describe("readGifts", () => {
  it("should summarize the start bids", async () => {
    const client = await authedClient();
    const env = await seedAuctionEvent("setup");
    await addPerson(env, "Tia Ana", "guest", 0, await authUid(client));
    await testSql`insert into auction_items (game_id, number, queue_pos, start_bid) values
      (${env.auctionId}, 1, 1, 10), (${env.auctionId}, 2, 2, 30), (${env.auctionId}, 3, 3, 15)`;

    const read = await readGifts(client, await codeOf(env.eventId));
    expect(read!.range).toEqual({ min: 10, max: 30 });
    expect(read!.items.map((i) => i.startBid)).toEqual([10, 30, 15]);
    expect(read!.summary).toEqual({ count: 3, min: 10, max: 30, avg: 18, sum: 55 });
  });
});
