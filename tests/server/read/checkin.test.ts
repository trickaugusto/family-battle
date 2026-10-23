import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { readCheckinDishes } from "../../../lib/server/read/checkin";
import { uploadMedia } from "../media/upload";

interface Env {
  adminAuthUid: string;
  eventId: string;
  battleId: string;
  familyId: string;
}

async function seedEvent(phase: string): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Pat') returning id`,
  );
  const [admin] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${m!.id}', 'admin') returning id`,
  );
  const adminAuthUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${adminAuthUid}', '${ev!.id}', '${admin!.id}', 'participant')`,
  );
  return { adminAuthUid, eventId: ev!.id, battleId: battle!.id, familyId: fam!.id };
}

async function addDish(env: Env, cookName: string, checkin: string): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${cookName}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status) values ('${env.eventId}', '${m!.id}', 'cook', 'active') returning id`,
  );
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin) values ('${env.battleId}', '${checkin}') returning id`,
  );
  const [de] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name, status) values ('${env.battleId}', 'Pudim ${cookName}', 'drawn') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'Café', 'drawn') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${d!.id}', '${p!.id}', '${de!.id}', '${ing!.id}')`,
  );
  return d!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("readCheckinDishes", () => {
  it("should list the dishes with the cook name and current status for the admin", async () => {
    const env = await seedEvent("checkin");
    const d1 = await addDish(env, "Lu", "confirmed");
    await addDish(env, "Bia", "pending");
    const dishes = await readCheckinDishes(env.adminAuthUid);
    expect(dishes).toHaveLength(2);
    const first = dishes.find((d) => d.dishId === d1)!;
    expect(first.cookName).toBe("Lu");
    expect(first.ingredientName).toBe("Café");
    expect(first.checkin).toBe("confirmed");
  });

  it("should expose the tasting number once the tasting starts", async () => {
    const env = await seedEvent("tasting");
    const d1 = await addDish(env, "Lu", "confirmed");
    await queryTestDb(`update dishes set tasting_number = 3 where id = '${d1}'`);
    const dishes = await readCheckinDishes(env.adminAuthUid);
    expect(dishes.find((d) => d.dishId === d1)!.tastingNumber).toBe(3);
  });

  it("should sign the dessert photo for the organizer", async () => {
    const env = await seedEvent("tasting");
    const d1 = await addDish(env, "Lu", "confirmed");
    const path = `${env.eventId}/dish/${d1}.jpg`;
    await queryTestDb(`update dishes set photo_path = '${path}' where id = '${d1}'`);
    await uploadMedia(path);
    const dishes = await readCheckinDishes(env.adminAuthUid);
    expect(dishes.find((d) => d.dishId === d1)!.photoUrl).toContain("token=");
  });

  it("should return an empty list for a non-admin device", async () => {
    const env = await seedEvent("checkin");
    await addDish(env, "Lu", "pending");
    const dishes = await readCheckinDishes(randomUUID());
    expect(dishes).toEqual([]);
  });
});
