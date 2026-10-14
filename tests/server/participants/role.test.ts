import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { changeOwnRole } from "../../../lib/server/participants/role";

const NOW = 1_700_000_000_000;

interface Person {
  authUid: string;
  participantId: string;
  eventId: string;
}

async function seedPerson(phase: string, role: string, paid: boolean): Promise<Person> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const cookStatus = role === "cook" ? "'active'" : "null";
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status, paid)
     values ('${ev!.id}', '${mem!.id}', '${role}', ${cookStatus}, ${paid}) returning id`,
  );
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${authUid}', '${ev!.id}', '${p!.id}', 'participant')`,
  );
  return { authUid, participantId: p!.id, eventId: ev!.id };
}

async function roleRow(id: string): Promise<{ role: string; cook_status: string | null }> {
  const rows = await queryTestDb<{ role: string; cook_status: string | null }>(
    `select role, cook_status from participants where id = '${id}'`,
  );
  return rows[0]!;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("changeOwnRole", () => {
  it("should flip a guest to cook with active status in setup", async () => {
    const person = await seedPerson("setup", "guest", false);
    const result = await changeOwnRole({ authUid: person.authUid, target: "cook", nowMs: NOW });
    expect(result).toEqual({ ok: true });
    expect(await roleRow(person.participantId)).toEqual({ role: "cook", cook_status: "active" });
  });

  it("should flip a cook to guest with null status in setup", async () => {
    const person = await seedPerson("setup", "cook", false);
    const result = await changeOwnRole({ authUid: person.authUid, target: "guest", nowMs: NOW });
    expect(result).toEqual({ ok: true });
    expect(await roleRow(person.participantId)).toEqual({ role: "guest", cook_status: null });
  });

  it("should refuse when the paid flag is set", async () => {
    const person = await seedPerson("setup", "cook", true);
    const result = await changeOwnRole({ authUid: person.authUid, target: "guest", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "already_paid" });
    expect(await roleRow(person.participantId)).toEqual({ role: "cook", cook_status: "active" });
  });

  it("should refuse outside setup", async () => {
    const person = await seedPerson("draw_open", "guest", false);
    const result = await changeOwnRole({ authUid: person.authUid, target: "cook", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "not_setup" });
  });

  it("should refuse an unbound device", async () => {
    const result = await changeOwnRole({ authUid: randomUUID(), target: "cook", nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });
});
