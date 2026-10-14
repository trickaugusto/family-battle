import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import {
  addDessert,
  addIngredient,
  removeDessert,
  removeIngredient,
} from "../../../lib/server/pools/pools";

interface Env {
  adminAuthUid: string;
  eventId: string;
  battleId: string;
}

async function seedEvent(phase = "setup"): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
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
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${adminAuthUid}', '${ev!.id}', '${admin!.id}', 'participant')`,
  );
  return { adminAuthUid, eventId: ev!.id, battleId: battle!.id };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("addDessert", () => {
  it("should add a dessert with a recipe link to the battle game", async () => {
    const env = await seedEvent();
    const result = await addDessert({
      adminAuthUid: env.adminAuthUid,
      name: "Torta de nozes",
      recipeUrl: "https://example.com/torta",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rows = await queryTestDb<{ name: string; recipe_url: string | null; game_id: string }>(
      `select name, recipe_url, game_id from desserts where id = '${result.id}'`,
    );
    expect(rows[0]).toMatchObject({ name: "Torta de nozes", recipe_url: "https://example.com/torta" });
    expect(rows[0]!.game_id).toBe(env.battleId);
  });

  it("should reject an empty name", async () => {
    const env = await seedEvent();
    const result = await addDessert({ adminAuthUid: env.adminAuthUid, name: "   " });
    expect(result).toEqual({ ok: false, reason: "invalid" });
  });

  it("should refuse a non-admin device", async () => {
    await seedEvent();
    const result = await addDessert({ adminAuthUid: randomUUID(), name: "Pudim" });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should refuse adding to the pool after setup", async () => {
    const env = await seedEvent("draw_open");
    const result = await addDessert({ adminAuthUid: env.adminAuthUid, name: "Pudim" });
    expect(result).toEqual({ ok: false, reason: "not_setup" });
  });
});

describe("addIngredient", () => {
  it("should add an ingredient by name", async () => {
    const env = await seedEvent();
    const result = await addIngredient({ adminAuthUid: env.adminAuthUid, name: "Cardamomo" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rows = await queryTestDb<{ name: string; game_id: string }>(
      `select name, game_id from ingredients where id = '${result.id}'`,
    );
    expect(rows[0]).toMatchObject({ name: "Cardamomo", game_id: env.battleId });
  });
});

describe("removeDessert", () => {
  it("should remove an available dessert", async () => {
    const env = await seedEvent();
    const added = await addDessert({ adminAuthUid: env.adminAuthUid, name: "Pudim" });
    if (!added.ok) throw new Error("setup");
    const result = await removeDessert({ adminAuthUid: env.adminAuthUid, id: added.id });
    expect(result).toEqual({ ok: true });
    const rows = await queryTestDb(`select 1 from desserts where id = '${added.id}'`);
    expect(rows).toHaveLength(0);
  });

  it("should not remove a dessert already drawn", async () => {
    const env = await seedEvent();
    const added = await addDessert({ adminAuthUid: env.adminAuthUid, name: "Pudim" });
    if (!added.ok) throw new Error("setup");
    await queryTestDb(`update desserts set status = 'drawn' where id = '${added.id}'`);
    const result = await removeDessert({ adminAuthUid: env.adminAuthUid, id: added.id });
    expect(result).toEqual({ ok: false, reason: "already_drawn" });
  });
});

describe("removeIngredient", () => {
  it("should remove an available ingredient", async () => {
    const env = await seedEvent();
    const added = await addIngredient({ adminAuthUid: env.adminAuthUid, name: "Café" });
    if (!added.ok) throw new Error("setup");
    const result = await removeIngredient({ adminAuthUid: env.adminAuthUid, id: added.id });
    expect(result).toEqual({ ok: true });
  });
});
