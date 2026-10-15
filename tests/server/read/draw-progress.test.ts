import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { readDrawProgress } from "../../../lib/server/read/draw-progress";

interface Env {
  adminAuthUid: string;
  eventId: string;
  battleId: string;
  familyId: string;
}

async function seedEvent(): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'draw_open') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Admin') returning id`,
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

/** Cozinheiro ativo e pago; opcionalmente com sobremesa e/ou ingrediente sorteados. */
async function addCook(
  env: Env,
  name: string,
  opts: { dessert?: string; ingredient?: string } = {},
): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status, paid)
     values ('${env.eventId}', '${m!.id}', 'cook', 'active', true) returning id`,
  );
  if (opts.dessert) {
    const [d] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${env.battleId}', '${opts.dessert}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into draws (participant_id, kind, dessert_id) values ('${p!.id}', 'dessert', '${d!.id}')`,
    );
  }
  if (opts.ingredient) {
    const [i] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${env.battleId}', '${opts.ingredient}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into draws (participant_id, kind, ingredient_id) values ('${p!.id}', 'ingredient', '${i!.id}')`,
    );
  }
  return p!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("readDrawProgress", () => {
  it("should list each cook with what they drew and how many are missing", async () => {
    const env = await seedEvent();
    await addCook(env, "Lu", { dessert: "Pudim", ingredient: "Café" });
    await addCook(env, "Bia", { dessert: "Pavlova" }); // falta o ingrediente
    await addCook(env, "Zé"); // não sorteou nada

    const progress = await readDrawProgress(env.adminAuthUid);
    expect(progress).not.toBeNull();
    expect(progress!.total).toBe(3);
    expect(progress!.done).toBe(1); // só a Lu completou os dois
    expect(progress!.cooks).toHaveLength(3);

    const lu = progress!.cooks.find((c) => c.name === "Lu")!;
    expect(lu.dessert).toBe("Pudim");
    expect(lu.ingredient).toBe("Café");
    expect(lu.complete).toBe(true);

    const bia = progress!.cooks.find((c) => c.name === "Bia")!;
    expect(bia.dessert).toBe("Pavlova");
    expect(bia.ingredient).toBeNull();
    expect(bia.complete).toBe(false);

    const ze = progress!.cooks.find((c) => c.name === "Zé")!;
    expect(ze.dessert).toBeNull();
    expect(ze.ingredient).toBeNull();
  });

  it("should return null for a non-admin device", async () => {
    const env = await seedEvent();
    await addCook(env, "Lu");
    expect(await readDrawProgress(randomUUID())).toBeNull();
  });
});
