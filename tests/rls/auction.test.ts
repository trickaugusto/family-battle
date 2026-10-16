import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Leilão (Plano 6): `games.auction_seed` (ordem da fila) fica fora do grant
 * de select; `auction_items.sold_at` é legível por quem está no evento; e
 * nenhuma escrita direta do cliente passa.
 */

type Fixture = { eventId: string; auctionId: string; participantId: string; itemId: string };

async function seedBound(uid: string): Promise<Fixture> {
  const fam = await queryTestDb<{ id: string }>("insert into families(name) values ('F') returning id");
  const ev = await queryTestDb<{ id: string }>(
    `insert into events(family_id, name, code, phase) values ('${fam[0]!.id}', 'ev', '${newCode()}', 'auction') returning id`,
  );
  const game = await queryTestDb<{ id: string }>(
    `insert into games(event_id, type) values ('${ev[0]!.id}', 'auction') returning id`,
  );
  const mem = await queryTestDb<{ id: string }>(
    `insert into members(family_id, name) values ('${fam[0]!.id}', 'Lu') returning id`,
  );
  const part = await queryTestDb<{ id: string }>(
    `insert into participants(event_id, member_id, role) values ('${ev[0]!.id}', '${mem[0]!.id}', 'guest') returning id`,
  );
  await queryTestDb(
    `insert into devices(auth_uid, event_id, participant_id, kind) values ('${uid}', '${ev[0]!.id}', '${part[0]!.id}', 'participant')`,
  );
  const item = await queryTestDb<{ id: string }>(
    `insert into auction_items(game_id, number, queue_pos, status, buyer_id, owner_id, price, sold_at)
     values ('${game[0]!.id}', 1, 1, 'sold', '${part[0]!.id}', '${part[0]!.id}', 20, now()) returning id`,
  );
  return { eventId: ev[0]!.id, auctionId: game[0]!.id, participantId: part[0]!.id, itemId: item[0]!.id };
}

async function columnType(table: string, column: string): Promise<string | null> {
  const rows = await queryTestDb<{ data_type: string }>(
    `select data_type from information_schema.columns
     where table_schema = 'public' and table_name = '${table}' and column_name = '${column}'`,
  );
  return rows[0]?.data_type ?? null;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("games.auction_seed", () => {
  it("should hide games.auction_seed from authenticated", async () => {
    expect(await columnType("games", "auction_seed")).toBe("bigint");
    const client = await authedClient();
    const { error } = await client.from("games").select("auction_seed");
    expect(error).toBeTruthy();
  });
});

describe("auction_items.sold_at", () => {
  it("should expose auction_items.sold_at to a participant of the event", async () => {
    const client = await authedClient();
    await seedBound(await authUid(client));
    const { data, error } = await client.from("auction_items").select("id, sold_at");
    expect(error).toBeNull();
    expect(data ?? []).toHaveLength(1);
    expect(data?.[0]?.sold_at).toBeTruthy();
  });
});

describe("auction_items.passed_at", () => {
  it("should expose auction_items.passed_at to a participant of the event", async () => {
    const client = await authedClient();
    const fx = await seedBound(await authUid(client));
    await queryTestDb(`update auction_items set passed_at = now() where id = '${fx.itemId}'`);
    const { data, error } = await client.from("auction_items").select("id, passed_at");
    expect(error).toBeNull();
    expect(data?.[0]?.passed_at).toBeTruthy();
  });
});

describe("auction writes", () => {
  it("should refuse any write to auction_items and resales from authenticated", async () => {
    const client = await authedClient();
    const fx = await seedBound(await authUid(client));

    await client.from("auction_items").update({ owner_id: null, listed_price: 999 }).eq("id", fx.itemId);
    const ins = await client
      .from("resales")
      .insert({ item_id: fx.itemId, seller_id: fx.participantId, buyer_id: fx.participantId, price: 10 });
    expect(ins.error).toBeTruthy();
    await client.from("auction_items").delete().eq("id", fx.itemId);

    const rows = await queryTestDb<{ owner_id: string | null; listed_price: number | null }>(
      `select owner_id, listed_price from auction_items where id = '${fx.itemId}'`,
    );
    expect(rows).toEqual([{ owner_id: fx.participantId, listed_price: null }]);
    expect(await queryTestDb("select 1 from resales")).toHaveLength(0);
  });

  it("should refuse a sold price below 10", async () => {
    const client = await authedClient();
    const fx = await seedBound(await authUid(client));
    await expect(queryTestDb(`update auction_items set price = 5 where id = '${fx.itemId}'`)).rejects.toThrow();
  });
});
