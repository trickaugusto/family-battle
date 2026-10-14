import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { setAdminPin } from "../../../lib/server/identity/admin-pin";
import { verifyPin } from "../../../lib/server/identity/pin-hash";

async function seedAdmin(code: string): Promise<string> {
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code) values ('${fam!.id}', 'ev', '${code}') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Pat') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, pin_fails, pin_locked_until)
     values ('${ev!.id}', '${m!.id}', 'admin', 4, now() + interval '5 min') returning id`,
  );
  return p!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("setAdminPin", () => {
  it("should set the admin PIN and clear the lock", async () => {
    const code = newCode();
    const adminId = await seedAdmin(code);
    await setAdminPin(code, "123456");

    const rows = await queryTestDb<{
      pin_hash: string | null;
      pin_fails: number;
      pin_locked_until: string | null;
    }>(`select pin_hash, pin_fails, pin_locked_until from participants where id = '${adminId}'`);
    expect(rows[0]!.pin_fails).toBe(0);
    expect(rows[0]!.pin_locked_until).toBeNull();
    expect(await verifyPin("123456", rows[0]!.pin_hash!)).toBe(true);
  });

  it("should reject a 4-digit admin PIN", async () => {
    const code = newCode();
    await seedAdmin(code);
    await expect(setAdminPin(code, "1234")).rejects.toThrow();
  });

  it("should throw when the event does not exist", async () => {
    await expect(setAdminPin("ZZZZ", "123456")).rejects.toThrow();
  });
});
