import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { setCheckin } from "../../../lib/server/battle/checkin";

interface Env {
  adminAuthUid: string;
  eventId: string;
  battleId: string;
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
  return { adminAuthUid, eventId: ev!.id, battleId: battle!.id };
}

async function addDish(env: Env): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id) values ('${env.battleId}') returning id`,
  );
  return d!.id;
}

async function checkinOf(dishId: string): Promise<string> {
  const rows = await queryTestDb<{ checkin: string }>(`select checkin from dishes where id = '${dishId}'`);
  return rows[0]!.checkin;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("setCheckin", () => {
  it("should confirm a dish during checkin", async () => {
    const env = await seedEvent("checkin");
    const dish = await addDish(env);
    const result = await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "confirmed" });
    expect(result).toEqual({ ok: true });
    expect(await checkinOf(dish)).toBe("confirmed");
  });

  it("should mark a dish absent and allow reverting to pending", async () => {
    const env = await seedEvent("checkin");
    const dish = await addDish(env);
    await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "absent" });
    expect(await checkinOf(dish)).toBe("absent");
    await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "pending" });
    expect(await checkinOf(dish)).toBe("pending");
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent("checkin");
    const dish = await addDish(env);
    const result = await setCheckin({ adminAuthUid: randomUUID(), dishId: dish, status: "confirmed" });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
    expect(await checkinOf(dish)).toBe("pending");
  });

  it("should refuse outside the checkin phase", async () => {
    const env = await seedEvent("tasting");
    const dish = await addDish(env);
    const result = await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "confirmed" });
    expect(result).toEqual({ ok: false, reason: "wrong_phase" });
  });

  it("should lock the check-in once the numbering was drawn", async () => {
    const env = await seedEvent("checkin");
    const dish = await addDish(env);
    await queryTestDb(`update games set tasting_seed = 1 where id = (select game_id from dishes where id = '${dish}')`);
    const result = await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "confirmed" });
    expect(result).toEqual({ ok: false, reason: "numbered" });
  });

  it("should refuse a dish from another event", async () => {
    const env = await seedEvent("checkin");
    const other = await seedEvent("checkin");
    const dish = await addDish(other);
    const result = await setCheckin({ adminAuthUid: env.adminAuthUid, dishId: dish, status: "confirmed" });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });
});
