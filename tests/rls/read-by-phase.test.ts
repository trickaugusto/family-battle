import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Leituras liberadas por fase (spec seção 2.3):
 * - dish_secrets só é legível a partir de grand_reveal (ou pelo admin);
 * - balance_ranking só devolve dados a partir de auction, e só do evento
 *   do próprio chamador.
 * O leitor precisa de um device vinculado ao evento.
 */

type Fixture = {
  eventId: string;
  battleId: string;
  participantId: string;
  dishId: string;
};

async function seedBound(authUidValue: string, phase: string): Promise<Fixture> {
  const fam = await queryTestDb<{ id: string }>(
    "insert into families(name) values ('F') returning id",
  );
  const ev = await queryTestDb<{ id: string }>(
    `insert into events(family_id, name, code, phase) values ('${fam[0]!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const game = await queryTestDb<{ id: string }>(
    `insert into games(event_id, type) values ('${ev[0]!.id}', 'battle') returning id`,
  );
  const mem = await queryTestDb<{ id: string }>(
    `insert into members(family_id, name) values ('${fam[0]!.id}', 'Lu') returning id`,
  );
  const part = await queryTestDb<{ id: string }>(
    `insert into participants(event_id, member_id, role) values ('${ev[0]!.id}', '${mem[0]!.id}', 'guest') returning id`,
  );
  await queryTestDb(
    `insert into wallets(participant_id, event_id, balance) values ('${part[0]!.id}', '${ev[0]!.id}', 250)`,
  );
  const dish = await queryTestDb<{ id: string }>(
    `insert into dishes(game_id) values ('${game[0]!.id}') returning id`,
  );
  const dessert = await queryTestDb<{ id: string }>(
    `insert into desserts(game_id, name) values ('${game[0]!.id}', 'Pudim') returning id`,
  );
  const ingredient = await queryTestDb<{ id: string }>(
    `insert into ingredients(game_id, name) values ('${game[0]!.id}', 'Café') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets(dish_id, cook_id, dessert_id, ingredient_id) values ('${dish[0]!.id}', '${part[0]!.id}', '${dessert[0]!.id}', '${ingredient[0]!.id}')`,
  );
  // Vincula o device ao participante (necessário para as policies).
  await queryTestDb(
    `insert into devices(auth_uid, event_id, participant_id, kind) values ('${authUidValue}', '${ev[0]!.id}', '${part[0]!.id}', 'participant')`,
  );
  return {
    eventId: ev[0]!.id,
    battleId: game[0]!.id,
    participantId: part[0]!.id,
    dishId: dish[0]!.id,
  };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("dish_secrets", () => {
  it("should be hidden before grand_reveal", async () => {
    const client = await authedClient();
    const uid = await authUid(client);
    await seedBound(uid, "tasting");

    const { data } = await client.from("dish_secrets").select("dish_id");
    expect(data ?? []).toHaveLength(0);
  });

  it("should be readable from grand_reveal onward", async () => {
    const client = await authedClient();
    const uid = await authUid(client);
    await seedBound(uid, "grand_reveal");

    const { data } = await client.from("dish_secrets").select("dish_id");
    expect(data ?? []).toHaveLength(1);
  });
});

describe("balance_ranking", () => {
  it("should return nothing before auction", async () => {
    const client = await authedClient();
    const uid = await authUid(client);
    const fx = await seedBound(uid, "tasting");

    const { data } = await client.rpc("balance_ranking", { p_event_id: fx.eventId });
    expect(data ?? []).toHaveLength(0);
  });

  it("should return the ranking from auction onward", async () => {
    const client = await authedClient();
    const uid = await authUid(client);
    const fx = await seedBound(uid, "auction");

    const { data } = await client.rpc("balance_ranking", { p_event_id: fx.eventId });
    expect((data ?? []).length).toBeGreaterThan(0);
  });

  it("should return no rows when the caller belongs to another event", async () => {
    const client = await authedClient();
    const uid = await authUid(client);
    await seedBound(uid, "auction");
    const outsider = await authedClient();
    const other = await seedBound(await authUid(outsider), "auction");

    const { data } = await client.rpc("balance_ranking", { p_event_id: other.eventId });
    expect(data ?? []).toHaveLength(0);
  });

  it("should return no rows to a session without a device", async () => {
    const bound = await authedClient();
    const fx = await seedBound(await authUid(bound), "auction");
    const stranger = await authedClient();

    const { data } = await stranger.rpc("balance_ranking", { p_event_id: fx.eventId });
    expect(data ?? []).toHaveLength(0);
  });
});
