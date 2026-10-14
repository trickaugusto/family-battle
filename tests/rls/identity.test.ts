import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { anonClient } from "./helpers";

/**
 * event_public e event_roster entregam, antes de existir um device vinculado,
 * só o que a entrada precisa: dados básicos do evento e a lista de nomes com
 * has_pin. Nunca o pin_hash, e nunca o admin sem PIN.
 */

interface Seeded {
  code: string;
  luId: string;
  adminId: string;
}

async function seedEvent(): Promise<Seeded> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('Fam') returning id`,
  );
  const familyId = fam!.id;
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${familyId}', 'Ev', '${code}', 'setup') returning id`,
  );
  const eventId = ev!.id;

  async function addParticipant(
    name: string,
    role: string,
    pinHash: string | null,
  ): Promise<string> {
    const [mem] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${familyId}', '${name}') returning id`,
    );
    const pin = pinHash === null ? "null" : `'${pinHash}'`;
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role, pin_hash)
       values ('${eventId}', '${mem!.id}', '${role}', ${pin}) returning id`,
    );
    return p!.id;
  }

  const adminId = await addParticipant("Patrick", "admin", null);
  const luId = await addParticipant("Tia Lu", "cook", "scrypt$fake");
  await addParticipant("Vo Ze", "cook", null);

  return { code, luId, adminId };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("event_roster", () => {
  it("should list the event roster for a valid code", async () => {
    const { code } = await seedEvent();
    const { data, error } = await anonClient().rpc("event_roster", { p_code: code });
    expect(error).toBeNull();
    const names = (data as { name: string }[]).map((r) => r.name).sort();
    expect(names).toEqual(["Tia Lu", "Vo Ze"]);
  });

  it("should hide an admin without PIN from the roster", async () => {
    const { code } = await seedEvent();
    const { data } = await anonClient().rpc("event_roster", { p_code: code });
    const names = (data as { name: string }[]).map((r) => r.name);
    expect(names).not.toContain("Patrick");
  });

  it("should list an admin who already has a PIN", async () => {
    const { code, adminId } = await seedEvent();
    await queryTestDb(
      `update participants set pin_hash = 'scrypt$admin' where id = '${adminId}'`,
    );
    const { data } = await anonClient().rpc("event_roster", { p_code: code });
    const names = (data as { name: string }[]).map((r) => r.name);
    expect(names).toContain("Patrick");
  });

  it("should return no rows for an unknown code", async () => {
    await seedEvent();
    const { data } = await anonClient().rpc("event_roster", { p_code: "ZZZZ" });
    expect(data).toEqual([]);
  });

  it("should expose has_pin but never pin_hash", async () => {
    const { code } = await seedEvent();
    const { data } = await anonClient().rpc("event_roster", { p_code: code });
    const lu = (data as { name: string; has_pin: boolean }[]).find((r) => r.name === "Tia Lu");
    expect(lu!.has_pin).toBe(true);
    expect(lu).not.toHaveProperty("pin_hash");
    const ze = (data as { name: string; has_pin: boolean }[]).find((r) => r.name === "Vo Ze");
    expect(ze!.has_pin).toBe(false);
  });
});

describe("event_public", () => {
  it("should return basic event data for a valid code", async () => {
    const { code } = await seedEvent();
    const { data, error } = await anonClient().rpc("event_public", { p_code: code });
    expect(error).toBeNull();
    const rows = data as { code: string; name: string; phase: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.code).toBe(code);
    expect(rows[0]!.phase).toBe("setup");
  });

  it("should return no rows for an unknown code", async () => {
    await seedEvent();
    const { data } = await anonClient().rpc("event_public", { p_code: "ZZZZ" });
    expect(data).toEqual([]);
  });
});
