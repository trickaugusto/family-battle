import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { drawItem, rerollItem } from "../../../lib/server/draw/draw";

const NOW = 1_700_000_000_000;

interface Env {
  eventId: string;
  battleId: string;
  familyId: string;
}

async function seedEvent(phase = "draw_open"): Promise<Env> {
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
  return { eventId: ev!.id, battleId: battle!.id, familyId: fam!.id };
}

async function addCook(env: Env, name = "Lu", role = "cook"): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const cookStatus = role === "cook" ? "'active'" : "null";
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status)
     values ('${env.eventId}', '${m!.id}', '${role}', ${cookStatus}) returning id`,
  );
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
  );
  return authUid;
}

async function addDesserts(env: Env, names: string[]): Promise<void> {
  for (const n of names) {
    await queryTestDb(`insert into desserts (game_id, name) values ('${env.battleId}', '${n}')`);
  }
}

async function addIngredients(env: Env, names: string[]): Promise<void> {
  for (const n of names) {
    await queryTestDb(`insert into ingredients (game_id, name) values ('${env.battleId}', '${n}')`);
  }
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("drawItem", () => {
  it("should draw a dessert and mark it drawn for a cook when the draw is open", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim", "Torta", "Pavlova"]);

    const result = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const status = await queryTestDb<{ status: string }>(
      `select status from desserts where id = '${result.itemId}'`,
    );
    expect(status[0]!.status).toBe("drawn");
    const draw = await queryTestDb<{ seed: string | null }>(
      `select seed from draws where dessert_id = '${result.itemId}'`,
    );
    expect(draw[0]!.seed).not.toBeNull();
  });

  it("should refuse a guest", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env, "Nena", "guest");
    await addDesserts(env, ["Pudim", "Torta"]);
    const result = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "not_cook" });
  });

  it("should refuse when the draw is not open", async () => {
    const env = await seedEvent("setup");
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim", "Torta"]);
    const result = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "not_open" });
  });

  it("should refuse drawing the same kind twice", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim", "Torta", "Pavlova"]);
    await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    const second = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(second).toEqual({ ok: false, reason: "already_drawn" });
  });

  it("should fail with pool_empty when nothing is available", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    const result = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "pool_empty" });
  });
});

describe("rerollItem", () => {
  it("should return the current item to the pool and draw another", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim", "Torta", "Pavlova"]);
    const first = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    if (!first.ok) throw new Error("setup");

    const result = await rerollItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Item diferente do primeiro.
    expect(result.itemId).not.toBe(first.itemId);

    // O descartado voltou pro pool (available) e tem discarded_at no draw antigo.
    const old = await queryTestDb<{ status: string }>(
      `select status from desserts where id = '${first.itemId}'`,
    );
    expect(old[0]!.status).toBe("available");
    const discarded = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from draws where dessert_id = '${first.itemId}' and discarded_at is not null`,
    );
    expect(Number(discarded[0]!.n)).toBe(1);
  });

  it("should refuse a second reroll", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim", "Torta", "Pavlova", "Brownie"]);
    await addIngredients(env, ["Café", "Gengibre", "Maracujá", "Canela"]);
    await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    await drawItem({ authUid, kind: "ingredient", nowMs: NOW });
    await rerollItem({ authUid, kind: "dessert", nowMs: NOW });
    const second = await rerollItem({ authUid, kind: "ingredient", nowMs: NOW });
    expect(second).toEqual({ ok: false, reason: "no_reroll_left" });
  });

  it("should refuse a reroll with no alternative", async () => {
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["Pudim"]); // só um item: sem alternativa pro re-roll
    const first = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    if (!first.ok) throw new Error("setup");
    const result = await rerollItem({ authUid, kind: "dessert", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "no_alternative" });
    // O sorteio atual não se perde.
    const status = await queryTestDb<{ status: string }>(
      `select status from desserts where id = '${first.itemId}'`,
    );
    expect(status[0]!.status).toBe("drawn");
  });

  it("should never redraw the discarded item", async () => {
    // A pureza do planReroll com 100 sementes já é coberta em tests/game/draw;
    // aqui só confirmamos a ligação no servidor: o re-roll pega o outro item.
    const env = await seedEvent();
    const authUid = await addCook(env);
    await addDesserts(env, ["A", "B"]);
    const first = await drawItem({ authUid, kind: "dessert", nowMs: NOW });
    if (!first.ok) throw new Error("setup");
    const re = await rerollItem({ authUid, kind: "dessert", nowMs: NOW });
    if (!re.ok) throw new Error("reroll failed");
    expect(re.itemId).not.toBe(first.itemId);
  });
});
