import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Canal Broadcast privado (R12 fechado, Plano 8). O Realtime autoriza a
 * assinatura de um canal privado rodando um `select` em `realtime.messages`
 * com o papel e o JWT de quem assina e `realtime.topic()` = tópico pedido.
 * Aqui simulamos exatamente isso em SQL: só o device do evento lê o tópico
 * `event:<código>`, e ninguém do lado do cliente escreve.
 */

async function seedEvent(): Promise<{ code: string; eventId: string }> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${code}', 'tasting') returning id`,
  );
  return { code, eventId: ev!.id };
}

async function bindParticipant(uid: string, eventId: string): Promise<void> {
  const [fam] = await queryTestDb<{ family_id: string }>(`select family_id from events where id = '${eventId}'`);
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.family_id}', 'Lu') returning id`,
  );
  const [part] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${eventId}', '${mem!.id}', 'guest') returning id`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${uid}', '${eventId}', '${part!.id}', 'participant')`,
  );
}

async function newUid(): Promise<string> {
  return authUid(await authedClient());
}

/** Quantas mensagens de broadcast do tópico a sessão `uid` enxerga (como o Realtime checa). */
async function visibleCount(uid: string, topic: string): Promise<number> {
  return testSql.begin(async (tx) => {
    await tx.unsafe(`set local role authenticated`);
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: uid, role: "authenticated" })}, true)`;
    await tx`select set_config('realtime.topic', ${topic}, true)`;
    const rows = await tx<{ n: number }[]>`
      select count(*)::int as n from realtime.messages where topic = ${topic} and extension = 'broadcast'`;
    return rows[0]!.n;
  });
}

async function publish(topic: string): Promise<void> {
  await testSql`insert into realtime.messages (topic, extension, event, private) values (${topic}, 'broadcast', 'notice', true)`;
}

describe("realtime.messages", () => {
  beforeEach(resetDb);
  afterEach(async () => {
    await testSql`delete from realtime.messages where topic like 'event:%'`;
  });
  afterAll(async () => {
    await testSql.end();
  });

  it("should let a participant read broadcasts of their own event", async () => {
    const ev = await seedEvent();
    const uid = await newUid();
    await bindParticipant(uid, ev.eventId);
    await publish(`event:${ev.code}`);

    expect(await visibleCount(uid, `event:${ev.code}`)).toBe(1);
  });

  it("should not let a participant read another event's topic", async () => {
    const mine = await seedEvent();
    const other = await seedEvent();
    const uid = await newUid();
    await bindParticipant(uid, mine.eventId);
    await publish(`event:${other.code}`);

    expect(await visibleCount(uid, `event:${other.code}`)).toBe(0);
  });

  it("should not let a session without a device read any topic", async () => {
    const ev = await seedEvent();
    await publish(`event:${ev.code}`);

    expect(await visibleCount(await newUid(), `event:${ev.code}`)).toBe(0);
  });

  it("should not let an authenticated session insert a broadcast", async () => {
    const ev = await seedEvent();
    const uid = await newUid();
    await bindParticipant(uid, ev.eventId);
    const topic = `event:${ev.code}`;

    const attempt = testSql.begin(async (tx) => {
      await tx.unsafe(`set local role authenticated`);
      await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: uid, role: "authenticated" })}, true)`;
      await tx`select set_config('realtime.topic', ${topic}, true)`;
      await tx`insert into realtime.messages (topic, extension, event, private) values (${topic}, 'broadcast', 'notice', true)`;
    });
    await expect(attempt).rejects.toThrow(/row-level security/);
  });
});
