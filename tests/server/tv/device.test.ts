import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { withTx } from "../../../lib/server/db";
import { bindTvDevice } from "../../../lib/server/identity/tv-device";

/**
 * Device da TV (D14): a TV não pareia. Abrir `/tv/[code]` e tocar uma vez cria
 * um device `kind='tv'` com `participant_id` nulo, o que já faz a RLS esconder
 * carteira, bilhetes, notas e votos (`current_participant_id()` nulo).
 */

interface Fixture {
  code: string;
  eventId: string;
  participantId: string;
}

async function seed(): Promise<Fixture> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', 'checkin') returning id`,
  );
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const [part] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role)
     values ('${ev!.id}', '${mem!.id}', 'cook') returning id`,
  );
  return { code, eventId: ev!.id, participantId: part!.id };
}

async function device(authUid: string) {
  const rows = await queryTestDb<{ event_id: string; participant_id: string | null; kind: string }>(
    `select event_id, participant_id, kind from devices where auth_uid = '${authUid}'`,
  );
  return rows[0] ?? null;
}

const TV_UID = "11111111-1111-4111-8111-111111111111";
const PHONE_UID = "22222222-2222-4222-8222-222222222222";

describe("bindTvDevice", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should bind a tv device without a participant", async () => {
    const f = await seed();
    const result = await withTx((tx) => bindTvDevice(tx, TV_UID, f.code));
    expect(result).toEqual({ ok: true, eventId: f.eventId });
    expect(await device(TV_UID)).toEqual({
      event_id: f.eventId,
      participant_id: null,
      kind: "tv",
    });
  });

  it("should be idempotent for the same device and keep a single row", async () => {
    const f = await seed();
    await withTx((tx) => bindTvDevice(tx, TV_UID, f.code));
    const again = await withTx((tx) => bindTvDevice(tx, TV_UID, f.code));
    expect(again).toEqual({ ok: true, eventId: f.eventId });
    const rows = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from devices where auth_uid = '${TV_UID}'`,
    );
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it("should refuse to bind a tv on a device that already belongs to a participant", async () => {
    const f = await seed();
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${PHONE_UID}', '${f.eventId}', '${f.participantId}', 'participant')`,
    );
    const result = await withTx((tx) => bindTvDevice(tx, PHONE_UID, f.code));
    expect(result).toEqual({ ok: false, reason: "device_is_participant" });
    // o vínculo da pessoa continua intacto
    expect(await device(PHONE_UID)).toEqual({
      event_id: f.eventId,
      participant_id: f.participantId,
      kind: "participant",
    });
  });

  it("should refuse an unknown event code", async () => {
    await seed();
    const result = await withTx((tx) => bindTvDevice(tx, TV_UID, "ZZZZ"));
    expect(result).toEqual({ ok: false, reason: "not_found" });
    expect(await device(TV_UID)).toBeNull();
  });

  it("should move a tv to another event when the code changes", async () => {
    const a = await seed();
    const b = await seed();
    await withTx((tx) => bindTvDevice(tx, TV_UID, a.code));
    const moved = await withTx((tx) => bindTvDevice(tx, TV_UID, b.code));
    expect(moved).toEqual({ ok: true, eventId: b.eventId });
    expect((await device(TV_UID))?.event_id).toBe(b.eventId);
  });
});
