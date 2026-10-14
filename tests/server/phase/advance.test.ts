import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { advancePhase } from "../../../lib/server/phase/advance";

const NOW = 1_700_000_000_000;

interface Env {
  adminAuthUid: string;
  eventId: string;
  familyId: string;
  battleId: string;
}

async function seedEvent(phase: string): Promise<Env> {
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
  return { adminAuthUid, eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

/** Cria um cozinheiro, opcionalmente pago e opcionalmente com sorteio feito. */
async function addCook(
  env: Env,
  name: string,
  opts: { paid?: boolean; drawn?: boolean } = {},
): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status, paid)
     values ('${env.eventId}', '${m!.id}', 'cook', 'active', ${opts.paid ?? false}) returning id`,
  );
  if (opts.drawn) {
    const [d] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${env.battleId}', 'Doce ${name}', 'drawn') returning id`,
    );
    const [i] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'Ing ${name}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into draws (participant_id, kind, dessert_id) values ('${p!.id}', 'dessert', '${d!.id}')`,
    );
    await queryTestDb(
      `insert into draws (participant_id, kind, ingredient_id) values ('${p!.id}', 'ingredient', '${i!.id}')`,
    );
  }
  return p!.id;
}

async function addPoolItems(env: Env, desserts: number, ingredients: number): Promise<void> {
  for (let i = 0; i < desserts; i += 1) {
    await queryTestDb(`insert into desserts (game_id, name) values ('${env.battleId}', 'D${i}-${randomUUID()}')`);
  }
  for (let i = 0; i < ingredients; i += 1) {
    await queryTestDb(`insert into ingredients (game_id, name) values ('${env.battleId}', 'I${i}-${randomUUID()}')`);
  }
}

async function phaseOf(eventId: string): Promise<string> {
  const rows = await queryTestDb<{ phase: string }>(`select phase from events where id = '${eventId}'`);
  return rows[0]!.phase;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("advancePhase", () => {
  it("should refuse a non-admin device", async () => {
    const env = await seedEvent("setup");
    const result = await advancePhase({
      adminAuthUid: randomUUID(),
      to: "draw_open",
      confirm: true,
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
    expect(await phaseOf(env.eventId)).toBe("setup");
  });

  it("should refuse skipping to checkin", async () => {
    const env = await seedEvent("setup");
    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "checkin",
      confirm: true,
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "invalid_transition" });
  });

  it("should block opening the draw with fewer than 3 paid cooks", async () => {
    const env = await seedEvent("setup");
    await addCook(env, "A", { paid: true });
    await addCook(env, "B", { paid: true });
    await addPoolItems(env, 10, 10);
    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "draw_open",
      confirm: true,
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok || result.reason !== "blocked") throw new Error("expected blocked");
    expect(result.kind).toBe("blocking");
    expect(result.messages.some((b) => b.includes("mínimo 3"))).toBe(true);
    expect(await phaseOf(env.eventId)).toBe("setup");
  });

  it("should turn unpaid cooks into guests when opening the draw", async () => {
    const env = await seedEvent("setup");
    await addCook(env, "A", { paid: true });
    await addCook(env, "B", { paid: true });
    await addCook(env, "C", { paid: true });
    const unpaid = await addCook(env, "D", { paid: false });
    await addPoolItems(env, 10, 10);

    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "draw_open",
      confirm: true,
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: true, phase: "draw_open" });

    const rows = await queryTestDb<{ role: string; cook_status: string | null }>(
      `select role, cook_status from participants where id = '${unpaid}'`,
    );
    expect(rows[0]).toEqual({ role: "guest", cook_status: null });
  });

  it("should require confirmation when there are only warnings", async () => {
    const env = await seedEvent("setup");
    await addCook(env, "A", { paid: true });
    await addCook(env, "B", { paid: true });
    await addCook(env, "C", { paid: true });
    await addCook(env, "D", { paid: false }); // vira warning
    await addPoolItems(env, 10, 10);

    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "draw_open",
      confirm: false,
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok || result.reason !== "blocked") throw new Error("expected blocked");
    expect(result.kind).toBe("needs_confirm");
    expect(result.messages.some((b) => b.includes("só come e vota"))).toBe(true);
    expect(await phaseOf(env.eventId)).toBe("setup");
  });

  it("should create one dish and secret per active cook on draw_closed", async () => {
    const env = await seedEvent("draw_open");
    const a = await addCook(env, "A", { paid: true, drawn: true });
    const b = await addCook(env, "B", { paid: true, drawn: true });
    await addCook(env, "C", { paid: true, drawn: true });

    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "draw_closed",
      confirm: true,
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: true, phase: "draw_closed" });

    const dishes = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from dishes where game_id = '${env.battleId}'`,
    );
    expect(Number(dishes[0]!.n)).toBe(3);

    const secrets = await queryTestDb<{ cook_id: string }>(
      `select cook_id from dish_secrets ds
       join dishes d on d.id = ds.dish_id where d.game_id = '${env.battleId}'`,
    );
    const cookIds = secrets.map((s) => s.cook_id).sort();
    expect(cookIds).toContain(a);
    expect(cookIds).toContain(b);
  });

  it("should block draw_closed while a cook has not drawn", async () => {
    const env = await seedEvent("draw_open");
    await addCook(env, "A", { paid: true, drawn: true });
    await addCook(env, "B", { paid: true, drawn: false }); // sem sorteio

    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "draw_closed",
      confirm: true,
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("blocked");

    const dishes = await queryTestDb(`select 1 from dishes where game_id = '${env.battleId}'`);
    expect(dishes).toHaveLength(0);
  });
});
