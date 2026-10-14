import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { enterWithPin } from "../../../lib/server/identity/enter";
import { PIN_LOCK_MS } from "../../../lib/game/identity";

const NOW = 1_700_000_000_000;

interface Fixture {
  code: string;
  cookId: string;
  adminId: string;
  eventId: string;
}

async function seed(): Promise<Fixture> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', 'setup') returning id`,
  );
  async function person(name: string, role: string): Promise<string> {
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', '${name}') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role)
       values ('${ev!.id}', '${m!.id}', '${role}') returning id`,
    );
    return p!.id;
  }
  const cookId = await person("Lu", "cook");
  const adminId = await person("Pat", "admin");
  return { code, cookId, adminId, eventId: ev!.id };
}

async function deviceCount(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ n: string }>(
    `select count(*)::text as n from devices where participant_id = '${participantId}'`,
  );
  return Number(rows[0]!.n);
}

async function row(participantId: string): Promise<{ pin_hash: string | null; pin_fails: number }> {
  const rows = await queryTestDb<{ pin_hash: string | null; pin_fails: number }>(
    `select pin_hash, pin_fails from participants where id = '${participantId}'`,
  );
  return rows[0]!;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("enterWithPin", () => {
  it("should create a PIN, bind the device and report created", async () => {
    const { code, cookId } = await seed();
    const result = await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    expect(result).toMatchObject({ ok: true, created: true });
    expect(await deviceCount(cookId)).toBe(1);
    expect((await row(cookId)).pin_hash).not.toBeNull();
  });

  it("should reject mismatched confirmation without saving a hash", async () => {
    const { code, cookId } = await seed();
    const result = await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "9999",
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "mismatch" });
    expect((await row(cookId)).pin_hash).toBeNull();
  });

  it("should refuse to create a PIN for an admin", async () => {
    const { code, adminId } = await seed();
    const result = await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: adminId,
      pin: "123456",
      confirmPin: "123456",
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "admin_needs_script" });
    expect((await row(adminId)).pin_hash).toBeNull();
  });

  it("should accept the right PIN on a second device", async () => {
    const { code, cookId } = await seed();
    await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    const result = await enterWithPin({
      authUid: "22222222-2222-2222-2222-222222222222",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      nowMs: NOW,
    });
    expect(result).toMatchObject({ ok: true, created: false });
    expect(await deviceCount(cookId)).toBe(2);
  });

  it("should count a wrong PIN", async () => {
    const { code, cookId } = await seed();
    await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    const result = await enterWithPin({
      authUid: "22222222-2222-2222-2222-222222222222",
      eventCode: code,
      participantId: cookId,
      pin: "0000",
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "wrong_pin" });
    expect((await row(cookId)).pin_fails).toBe(1);
  });

  it("should lock after 5 wrong PINs", async () => {
    const { code, cookId } = await seed();
    await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    let result;
    for (let i = 0; i < 5; i++) {
      result = await enterWithPin({
        authUid: "22222222-2222-2222-2222-222222222222",
        eventCode: code,
        participantId: cookId,
        pin: "0000",
        nowMs: NOW,
      });
    }
    expect(result).toMatchObject({ ok: false, reason: "locked" });
    expect((await row(cookId)).pin_fails).toBe(0);
  });

  it("should stay locked even with the right PIN until the lock expires", async () => {
    const { code, cookId } = await seed();
    await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    for (let i = 0; i < 5; i++) {
      await enterWithPin({
        authUid: "22222222-2222-2222-2222-222222222222",
        eventCode: code,
        participantId: cookId,
        pin: "0000",
        nowMs: NOW,
      });
    }
    const stillLocked = await enterWithPin({
      authUid: "22222222-2222-2222-2222-222222222222",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      nowMs: NOW + PIN_LOCK_MS - 1,
    });
    expect(stillLocked).toMatchObject({ ok: false, reason: "locked" });
  });

  it("should unlock and reset failures after the lock expires", async () => {
    const { code, cookId } = await seed();
    await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    for (let i = 0; i < 5; i++) {
      await enterWithPin({
        authUid: "22222222-2222-2222-2222-222222222222",
        eventCode: code,
        participantId: cookId,
        pin: "0000",
        nowMs: NOW,
      });
    }
    const ok = await enterWithPin({
      authUid: "22222222-2222-2222-2222-222222222222",
      eventCode: code,
      participantId: cookId,
      pin: "1234",
      nowMs: NOW + PIN_LOCK_MS,
    });
    expect(ok).toMatchObject({ ok: true, created: false });
    expect((await row(cookId)).pin_fails).toBe(0);
  });

  it("should not let a concurrent creation overwrite the first PIN", async () => {
    const { code, cookId } = await seed();
    const [a, b] = await Promise.all([
      enterWithPin({
        authUid: "11111111-1111-1111-1111-111111111111",
        eventCode: code,
        participantId: cookId,
        pin: "1234",
        confirmPin: "1234",
        nowMs: NOW,
      }),
      enterWithPin({
        authUid: "22222222-2222-2222-2222-222222222222",
        eventCode: code,
        participantId: cookId,
        pin: "5678",
        confirmPin: "5678",
        nowMs: NOW,
      }),
    ]);
    const results = [a, b];
    const created = results.filter((r) => r.ok && r.created);
    const wrong = results.filter((r) => !r.ok && r.reason === "wrong_pin");
    expect(created).toHaveLength(1);
    expect(wrong).toHaveLength(1);
  });

  it("should move a device bound to another event", async () => {
    const first = await seed();
    const second = await seed();
    const authUid = "33333333-3333-3333-3333-333333333333";
    await enterWithPin({
      authUid,
      eventCode: first.code,
      participantId: first.cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    await enterWithPin({
      authUid,
      eventCode: second.code,
      participantId: second.cookId,
      pin: "4321",
      confirmPin: "4321",
      nowMs: NOW,
    });
    const rows = await queryTestDb<{ event_id: string; participant_id: string }>(
      `select event_id, participant_id from devices where auth_uid = '${authUid}'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.event_id).toBe(second.eventId);
    expect(rows[0]!.participant_id).toBe(second.cookId);
  });

  it("should return not_found when participant and code do not match", async () => {
    const first = await seed();
    const second = await seed();
    const result = await enterWithPin({
      authUid: "11111111-1111-1111-1111-111111111111",
      eventCode: second.code,
      participantId: first.cookId,
      pin: "1234",
      confirmPin: "1234",
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });
});
