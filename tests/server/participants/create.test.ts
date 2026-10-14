import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { createParticipant } from "../../../lib/server/participants/create";

const NOW = 1_700_000_000_000;

interface Fixture {
  code: string;
  familyId: string;
  eventId: string;
}

/** Família + evento (fase dada) + jogo battle, pronto pro cadastro aberto. */
async function seed(phase: string): Promise<Fixture> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', '${phase}') returning id`,
  );
  await queryTestDb(`insert into games (event_id, type) values ('${ev!.id}', 'battle')`);
  return { code, familyId: fam!.id, eventId: ev!.id };
}

async function balance(participantId: string): Promise<number | null> {
  const rows = await queryTestDb<{ balance: number }>(
    `select balance from wallets where participant_id = '${participantId}'`,
  );
  return rows[0]?.balance ?? null;
}

async function ledgerCount(participantId: string, reason: string): Promise<number> {
  const rows = await queryTestDb<{ n: string }>(
    `select count(*)::text as n from coin_ledger
     where participant_id = '${participantId}' and reason = '${reason}'`,
  );
  return Number(rows[0]!.n);
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("createParticipant", () => {
  it("should create member, participant and a zero wallet for a guest in setup", async () => {
    const { code } = await seed("setup");
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: code,
      name: "Vó Nena",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const rows = await queryTestDb<{ role: string; cook_status: string | null; paid: boolean }>(
      `select role, cook_status, paid from participants where id = '${result.participantId}'`,
    );
    expect(rows[0]).toMatchObject({ role: "guest", cook_status: null, paid: false });
    expect(await balance(result.participantId)).toBe(0);
  });

  it("should create a cook with active status and false paid in setup", async () => {
    const { code } = await seed("setup");
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: code,
      name: "Tia Lu",
      choice: "cook",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rows = await queryTestDb<{ role: string; cook_status: string | null }>(
      `select role, cook_status from participants where id = '${result.participantId}'`,
    );
    expect(rows[0]).toMatchObject({ role: "cook", cook_status: "active" });
  });

  it("should reject a duplicate name with name_taken", async () => {
    const { code } = await seed("setup");
    const common = { eventCode: code, name: "Tia Lu", choice: "cook" as const, nowMs: NOW };
    await createParticipant({ ...common, authUid: randomUUID(), idempotencyKey: randomUUID() });
    const second = await createParticipant({
      ...common,
      authUid: randomUUID(),
      idempotencyKey: randomUUID(),
    });
    expect(second).toEqual({ ok: false, reason: "name_taken" });
  });

  it("should reject an invalid name", async () => {
    const { code } = await seed("setup");
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: code,
      name: "   ",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "invalid_name" });
  });

  it("should reject an unknown event", async () => {
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: newCode(),
      name: "Alguém",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "event_not_found" });
  });

  it("should credit start once when registering during checkin and never twice for the same key", async () => {
    const { code } = await seed("checkin");
    const key = randomUUID();
    const args = {
      authUid: randomUUID(),
      eventCode: code,
      name: "Tardio",
      choice: "guest" as const,
      idempotencyKey: key,
      nowMs: NOW,
    };
    const first = await createParticipant(args);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(await balance(first.participantId)).toBe(100);
    expect(await ledgerCount(first.participantId, "start")).toBe(1);

    // Mesma chave: idempotente, nenhum crédito novo.
    const again = await createParticipant(args);
    expect(again).toEqual(first);
    expect(await ledgerCount(first.participantId, "start")).toBe(1);
  });

  it("should refuse a cook registration once the draw is open", async () => {
    const { code } = await seed("draw_open");
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: code,
      name: "Atrasado",
      choice: "cook",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: false, reason: "closed" });
  });

  it("should still allow a guest to register after the draw is open", async () => {
    const { code } = await seed("draw_open");
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: code,
      name: "Convidado Tardio",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
  });

  it("should bind the device to the new participant", async () => {
    const { code } = await seed("setup");
    const authUid = randomUUID();
    const result = await createParticipant({
      authUid,
      eventCode: code,
      name: "Pessoa",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rows = await queryTestDb<{ participant_id: string }>(
      `select participant_id from devices where auth_uid = '${authUid}'`,
    );
    expect(rows[0]!.participant_id).toBe(result.participantId);
  });
});
