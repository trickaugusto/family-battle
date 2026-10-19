import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { readTasting } from "../../../lib/server/read/tasting";
import { uploadMedia } from "../media/upload";

interface Env {
  code: string;
  battleId: string;
  participantId: string;
  ownDishId: string;
  otherDishId: string;
}

async function seedBound(client: SupabaseClient): Promise<Env> {
  const uid = await authUid(client);
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${code}', 'tasting') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Cook') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status) values ('${ev!.id}', '${m!.id}', 'cook', 'active') returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${ev!.id}', 0)`);
  const ownDishId = await addDish(battle!.id, p!.id, 2, code);
  const otherDishId = await addDish(battle!.id, null, 1, code);
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${uid}', '${ev!.id}', '${p!.id}', 'participant')`,
  );
  return { code, battleId: battle!.id, participantId: p!.id, ownDishId, otherDishId };
}

async function addDish(battleId: string, cookId: string | null, num: number, code: string): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number, dessert_name) values ('${battleId}', 'confirmed', ${num}, 'Doce ${num}-${code}') returning id`,
  );
  if (cookId) {
    const [de] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${battleId}', 'De-${d!.id}', 'drawn') returning id`,
    );
    const [ing] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${battleId}', 'In-${d!.id}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${d!.id}', '${cookId}', '${de!.id}', '${ing!.id}')`,
    );
  }
  for (let pos = 1; pos <= 4; pos += 1) {
    await queryTestDb(
      `insert into dish_guess_options (dish_id, position, ingredient_name) values ('${d!.id}', ${pos}, 'Opt${pos}-${d!.id}')`,
    );
  }
  return d!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("readTasting", () => {
  it("should list the dishes to rate without the voter's own, with guess options", async () => {
    const client = await authedClient();
    const env = await seedBound(client);
    const data = await readTasting(client, env.code, await authUid(client));
    expect(data).not.toBeNull();
    expect(data!.ownDishId).toBe(env.ownDishId);
    const ids = data!.dishes.map((d) => d.dishId);
    expect(ids).toContain(env.otherDishId);
    expect(ids).not.toContain(env.ownDishId);
    const other = data!.dishes.find((d) => d.dishId === env.otherDishId)!;
    expect(other.tastingNumber).toBe(1);
    expect(other.options).toHaveLength(4);
  });

  it("should include my existing ratings so a reload keeps answers", async () => {
    const client = await authedClient();
    const env = await seedBound(client);
    await queryTestDb(
      `insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
       values ('${env.battleId}', '${env.participantId}', '${env.otherDishId}', 5, 4, 3, 2, 1)`,
    );
    const data = await readTasting(client, env.code, await authUid(client));
    const mine = data!.myRatings.find((r) => r.dishId === env.otherDishId)!;
    expect(mine.tasty).toBe(5);
    expect(mine.ingredientGuess).toBe(1);
  });

  it("should sign the dessert photo of the dishes to rate", async () => {
    const client = await authedClient();
    const env = await seedBound(client);
    const [ev] = await queryTestDb<{ event_id: string }>(`select event_id from games where id = '${env.battleId}'`);
    const path = `${ev!.event_id}/dish/${env.otherDishId}.jpg`;
    await queryTestDb(`update dishes set photo_path = '${path}' where id = '${env.otherDishId}'`);
    await uploadMedia(path);
    const read = await readTasting(client, env.code, await authUid(client));
    const other = read!.dishes.find((d) => d.dishId === env.otherDishId);
    expect(other!.photoUrl).toContain("/storage/v1/object/sign/event-media/");
  });
});
