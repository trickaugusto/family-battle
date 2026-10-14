import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { setPaid } from "../../../lib/server/participants/pay";

interface Env {
  adminAuthUid: string;
  cookId: string;
  guestId: string;
  eventId: string;
}

async function seedEvent(): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', 'setup') returning id`,
  );
  async function person(name: string, role: string, cookStatus: string): Promise<string> {
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', '${name}') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role, cook_status)
       values ('${ev!.id}', '${m!.id}', '${role}', ${cookStatus}) returning id`,
    );
    return p!.id;
  }
  const adminId = await person("Pat", "admin", "null");
  const cookId = await person("Lu", "cook", "'active'");
  const guestId = await person("Nena", "guest", "null");
  const adminAuthUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${adminAuthUid}', '${ev!.id}', '${adminId}', 'participant')`,
  );
  return { adminAuthUid, cookId, guestId, eventId: ev!.id };
}

async function paidOf(id: string): Promise<boolean> {
  const rows = await queryTestDb<{ paid: boolean }>(
    `select paid from participants where id = '${id}'`,
  );
  return rows[0]!.paid;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("setPaid", () => {
  it("should let the event admin mark a cook as paid", async () => {
    const env = await seedEvent();
    const result = await setPaid({
      adminAuthUid: env.adminAuthUid,
      participantId: env.cookId,
      paid: true,
    });
    expect(result).toEqual({ ok: true });
    expect(await paidOf(env.cookId)).toBe(true);
  });

  it("should let the admin unmark a paid cook", async () => {
    const env = await seedEvent();
    await setPaid({ adminAuthUid: env.adminAuthUid, participantId: env.cookId, paid: true });
    const result = await setPaid({
      adminAuthUid: env.adminAuthUid,
      participantId: env.cookId,
      paid: false,
    });
    expect(result).toEqual({ ok: true });
    expect(await paidOf(env.cookId)).toBe(false);
  });

  it("should refuse marking a non-cook as paid", async () => {
    const env = await seedEvent();
    const result = await setPaid({
      adminAuthUid: env.adminAuthUid,
      participantId: env.guestId,
      paid: true,
    });
    expect(result).toEqual({ ok: false, reason: "not_cook" });
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent();
    const result = await setPaid({
      adminAuthUid: randomUUID(),
      participantId: env.cookId,
      paid: true,
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });
});
