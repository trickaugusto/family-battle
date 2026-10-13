import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "./helpers";

/**
 * Integration tests for the hub/identity/wallet schema.
 * Require the local Supabase running with migrations applied (npm run db:reset).
 */

async function familyId(): Promise<string> {
  const rows = await queryTestDb<{ id: string }>(
    "insert into families(name) values ('Teste') returning id",
  );
  return rows[0]!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("events.code", () => {
  it("should accept four valid letters", async () => {
    const fid = await familyId();
    await expect(
      queryTestDb(`insert into events(family_id, name, code) values ('${fid}', 'x', '${newCode()}')`),
    ).resolves.toBeTruthy();
  });

  it("should reject forbidden letters (O, I, L)", async () => {
    const fid = await familyId();
    await expect(
      queryTestDb(`insert into events(family_id, name, code) values ('${fid}', 'y', 'AOCD')`),
    ).rejects.toThrow();
  });
});

describe("wallets", () => {
  it("should not allow a negative balance", async () => {
    const fid = await familyId();
    const ev = await queryTestDb<{ id: string }>(
      `insert into events(family_id, name, code) values ('${fid}', 'ev', '${newCode()}') returning id`,
    );
    const mem = await queryTestDb<{ id: string }>(
      `insert into members(family_id, name) values ('${fid}', 'Carteira') returning id`,
    );
    const part = await queryTestDb<{ id: string }>(
      `insert into participants(event_id, member_id, role) values ('${ev[0]!.id}', '${mem[0]!.id}', 'guest') returning id`,
    );
    await queryTestDb(
      `insert into wallets(participant_id, event_id, balance) values ('${part[0]!.id}', '${ev[0]!.id}', 100)`,
    );
    await expect(
      queryTestDb(`update wallets set balance = -1 where participant_id = '${part[0]!.id}'`),
    ).rejects.toThrow();
  });
});

describe("members", () => {
  it("should enforce a unique name per family", async () => {
    const fid = await familyId();
    await queryTestDb(`insert into members(family_id, name) values ('${fid}', 'Dup')`);
    await expect(
      queryTestDb(`insert into members(family_id, name) values ('${fid}', 'Dup')`),
    ).rejects.toThrow();
  });
});

describe("participants.role", () => {
  it("should reject an invalid role", async () => {
    const fid = await familyId();
    const ev = await queryTestDb<{ id: string }>(
      `insert into events(family_id, name, code) values ('${fid}', 'ev', '${newCode()}') returning id`,
    );
    const mem = await queryTestDb<{ id: string }>(
      `insert into members(family_id, name) values ('${fid}', 'Pat') returning id`,
    );
    await expect(
      queryTestDb(
        `insert into participants(event_id, member_id, role) values ('${ev[0]!.id}', '${mem[0]!.id}', 'invalido')`,
      ),
    ).rejects.toThrow();
  });
});
