import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { advanceReveal } from "../../../lib/server/phase/reveal";

interface Env {
  adminAuthUid: string;
  eventId: string;
}

async function seedEvent(phase: string, revealStep = 0): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase, reveal_step) values ('${fam!.id}', 'ev', '${newCode()}', '${phase}', ${revealStep}) returning id`,
  );
  await queryTestDb(`insert into games (event_id, type) values ('${ev!.id}', 'battle')`);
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
  return { adminAuthUid, eventId: ev!.id };
}

async function revealStepOf(eventId: string): Promise<number> {
  const rows = await queryTestDb<{ reveal_step: number }>(`select reveal_step from events where id = '${eventId}'`);
  return rows[0]!.reveal_step;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("advanceReveal", () => {
  it("should increment reveal_step within qualif_revealed", async () => {
    const env = await seedEvent("qualif_revealed", 0);
    const result = await advanceReveal({ adminAuthUid: env.adminAuthUid });
    expect(result).toEqual({ ok: true, revealStep: 1 });
    expect(await revealStepOf(env.eventId)).toBe(1);
  });

  it("should stop the qualif reveal at the finalists step", async () => {
    const env = await seedEvent("qualif_revealed", 1);
    const result = await advanceReveal({ adminAuthUid: env.adminAuthUid });
    expect(result).toEqual({ ok: false, reason: "already_last" });
    expect(await revealStepOf(env.eventId)).toBe(1);
  });

  it("should cap reveal_step at the last sub-step", async () => {
    const env = await seedEvent("grand_reveal", 2);
    const result = await advanceReveal({ adminAuthUid: env.adminAuthUid });
    expect(result).toEqual({ ok: false, reason: "already_last" });
    expect(await revealStepOf(env.eventId)).toBe(2);
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent("qualif_revealed", 0);
    const result = await advanceReveal({ adminAuthUid: randomUUID() });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
    expect(await revealStepOf(env.eventId)).toBe(0);
  });

  it("should refuse outside a reveal phase", async () => {
    const env = await seedEvent("tasting", 0);
    const result = await advanceReveal({ adminAuthUid: env.adminAuthUid });
    expect(result).toEqual({ ok: false, reason: "wrong_phase" });
  });
});
