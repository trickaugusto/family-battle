import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { removeParticipant, renameParticipant } from "../../../lib/server/participants/manage";

interface Env {
  adminAuthUid: string;
  adminId: string;
  familyId: string;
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
  return { adminAuthUid, adminId: admin!.id, familyId: fam!.id, eventId: ev!.id };
}

async function addPerson(env: Env, name: string, role = "guest"): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', '${role}') returning id`,
  );
  await queryTestDb(
    `insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 50)`,
  );
  await queryTestDb(
    `insert into coin_ledger (participant_id, amount, reason) values ('${p!.id}', 50, 'start')`,
  );
  return p!.id;
}

async function nameOf(participantId: string): Promise<string | null> {
  const rows = await queryTestDb<{ name: string }>(
    `select m.name from participants p join members m on m.id = p.member_id where p.id = '${participantId}'`,
  );
  return rows[0]?.name ?? null;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("renameParticipant", () => {
  it("should rename the member of the target participant", async () => {
    const env = await seedEvent();
    const id = await addPerson(env, "Ze");
    const result = await renameParticipant({
      adminAuthUid: env.adminAuthUid,
      participantId: id,
      name: "Vô Zé",
    });
    expect(result).toEqual({ ok: true });
    expect(await nameOf(id)).toBe("Vô Zé");
  });

  it("should reject a name already used in the family", async () => {
    const env = await seedEvent();
    await addPerson(env, "Lu");
    const other = await addPerson(env, "Nena");
    const result = await renameParticipant({
      adminAuthUid: env.adminAuthUid,
      participantId: other,
      name: "Lu",
    });
    expect(result).toEqual({ ok: false, reason: "name_taken" });
  });

  it("should reject an empty name", async () => {
    const env = await seedEvent();
    const id = await addPerson(env, "Ze");
    const result = await renameParticipant({
      adminAuthUid: env.adminAuthUid,
      participantId: id,
      name: "   ",
    });
    expect(result).toEqual({ ok: false, reason: "invalid_name" });
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent();
    const id = await addPerson(env, "Ze");
    const result = await renameParticipant({
      adminAuthUid: randomUUID(),
      participantId: id,
      name: "Zé",
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });
});

describe("removeParticipant", () => {
  it("should remove a participant and cascade the wallet and ledger", async () => {
    const env = await seedEvent();
    const id = await addPerson(env, "Nena");
    const result = await removeParticipant({ adminAuthUid: env.adminAuthUid, participantId: id });
    expect(result).toEqual({ ok: true });

    const parts = await queryTestDb(`select 1 from participants where id = '${id}'`);
    const wallets = await queryTestDb(`select 1 from wallets where participant_id = '${id}'`);
    const ledger = await queryTestDb(`select 1 from coin_ledger where participant_id = '${id}'`);
    expect(parts).toHaveLength(0);
    expect(wallets).toHaveLength(0);
    expect(ledger).toHaveLength(0);
  });

  it("should never remove the admin", async () => {
    const env = await seedEvent();
    const result = await removeParticipant({
      adminAuthUid: env.adminAuthUid,
      participantId: env.adminId,
    });
    expect(result).toEqual({ ok: false, reason: "is_admin" });
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent();
    const id = await addPerson(env, "Nena");
    const result = await removeParticipant({ adminAuthUid: randomUUID(), participantId: id });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });
});
