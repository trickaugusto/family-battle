import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Pools e sorteio são invisíveis pro cliente: desserts, ingredients e draws
 * não têm policy de select (0005), então nem o participante vinculado lê. A
 * contagem sai só pela função agregada pool_count().
 */

interface Fixture {
  eventId: string;
  battleId: string;
  participantId: string;
}

async function seedBound(authUidValue: string): Promise<Fixture> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'draw_open') returning id`,
  );
  const [game] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const [part] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${mem!.id}', 'cook') returning id`,
  );
  const [dessert] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name) values ('${game!.id}', 'Pudim') returning id`,
  );
  await queryTestDb(`insert into ingredients (game_id, name) values ('${game!.id}', 'Café')`);
  await queryTestDb(
    `insert into draws (participant_id, kind, dessert_id) values ('${part!.id}', 'dessert', '${dessert!.id}')`,
  );
  await queryTestDb(`update desserts set status = 'drawn' where id = '${dessert!.id}'`);
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUidValue}', '${ev!.id}', '${part!.id}', 'participant')`,
  );
  return { eventId: ev!.id, battleId: game!.id, participantId: part!.id };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("pools visibility", () => {
  it("should hide desserts from a bound participant", async () => {
    const client = await authedClient();
    await seedBound(await authUid(client));
    const { data } = await client.from("desserts").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("should hide ingredients from a bound participant", async () => {
    const client = await authedClient();
    await seedBound(await authUid(client));
    const { data } = await client.from("ingredients").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("should hide draws from a bound participant", async () => {
    const client = await authedClient();
    await seedBound(await authUid(client));
    const { data } = await client.from("draws").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("should expose only the available counts through pool_count", async () => {
    const client = await authedClient();
    const fx = await seedBound(await authUid(client));
    const { data } = await client.rpc("pool_count", { p_game_id: fx.battleId });
    // 1 sobremesa (sorteada → não disponível) e 1 ingrediente disponível.
    expect(data).toEqual([{ desserts_available: 0, ingredients_available: 1 }]);
  });
});

describe("draws schema", () => {
  it("should carry a bigint seed column for reproducible draws", async () => {
    const rows = await queryTestDb<{ data_type: string }>(
      `select data_type from information_schema.columns
       where table_schema = 'public' and table_name = 'draws' and column_name = 'seed'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.data_type).toBe("bigint");
  });
});
