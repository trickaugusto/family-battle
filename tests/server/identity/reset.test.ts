import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { resetPin } from "../../../lib/server/identity/reset";

interface Fx {
  adminUid: string;
  cookId: string;
  adminId: string;
  cookUid: string;
}

async function seedEvent(code?: string): Promise<Fx & { eventId: string }> {
  const adminUid = crypto.randomUUID();
  const cookUid = crypto.randomUUID();
  const cookUid2 = crypto.randomUUID();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code) values ('${fam!.id}', 'ev', '${code ?? newCode()}') returning id`,
  );
  async function person(name: string, role: string, pin: string | null): Promise<string> {
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', '${name}') returning id`,
    );
    const pinVal = pin === null ? "null" : `'${pin}'`;
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role, pin_hash, pin_fails)
       values ('${ev!.id}', '${m!.id}', '${role}', ${pinVal}, 3) returning id`,
    );
    return p!.id;
  }
  const adminId = await person("Pat", "admin", "scrypt$admin");
  const cookId = await person("Lu", "cook", "scrypt$cook");
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id) values ('${adminUid}', '${ev!.id}', '${adminId}')`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id) values ('${cookUid}', '${ev!.id}', '${cookId}')`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id) values ('${cookUid2}', '${ev!.id}', '${cookId}')`,
  );
  return { adminUid, cookId, adminId, cookUid, eventId: ev!.id };
}

async function cook(cookId: string): Promise<{ pin_hash: string | null; pin_fails: number }> {
  const rows = await queryTestDb<{ pin_hash: string | null; pin_fails: number }>(
    `select pin_hash, pin_fails from participants where id = '${cookId}'`,
  );
  return rows[0]!;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("resetPin", () => {
  it("should reset a participant PIN and unbind all their devices", async () => {
    const { adminUid, cookId } = await seedEvent();
    const result = await resetPin(adminUid, cookId);
    expect(result).toEqual({ ok: true });
    const c = await cook(cookId);
    expect(c.pin_hash).toBeNull();
    expect(c.pin_fails).toBe(0);
    const devices = await queryTestDb<{ auth_uid: string }>(
      `select auth_uid from devices where participant_id = '${cookId}'`,
    );
    expect(devices).toHaveLength(0);
  });

  it("should forbid reset by a non-admin", async () => {
    const { cookUid, cookId } = await seedEvent();
    const result = await resetPin(cookUid, cookId);
    expect(result).toEqual({ ok: false, reason: "forbidden" });
    expect((await cook(cookId)).pin_hash).not.toBeNull();
  });

  it("should forbid reset by an admin of another event", async () => {
    const other = await seedEvent();
    const target = await seedEvent();
    const result = await resetPin(other.adminUid, target.cookId);
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should refuse to reset the admin PIN", async () => {
    const { adminUid, adminId } = await seedEvent();
    const result = await resetPin(adminUid, adminId);
    expect(result).toEqual({ ok: false, reason: "admin_by_script" });
  });
});
