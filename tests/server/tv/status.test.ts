import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { tvStatus } from "../../../lib/server/read/tv";

/**
 * `tvStatus` responde a única pergunta da página `/tv/[code]`: este navegador
 * já está vinculado a este evento? Sem device, a RLS não devolve linha de
 * `devices`, então a resposta é `unbound` e a página pede o toque único.
 */

async function seedEvent(): Promise<{ code: string; eventId: string }> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', 'setup') returning id`,
  );
  return { code, eventId: ev!.id };
}

describe("tvStatus", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should report unbound when the browser has no device", async () => {
    const { code } = await seedEvent();
    const client = await authedClient();
    expect(await tvStatus(client, code)).toBe("unbound");
  });

  it("should report connected once the tv device is bound", async () => {
    const { code, eventId } = await seedEvent();
    const client = await authedClient();
    const uid = await authUid(client);
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${uid}', '${eventId}', null, 'tv')`,
    );
    expect(await tvStatus(client, code)).toBe("connected");
  });

  it("should report unbound when the device belongs to another event", async () => {
    const mine = await seedEvent();
    const other = await seedEvent();
    const client = await authedClient();
    const uid = await authUid(client);
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${uid}', '${other.eventId}', null, 'tv')`,
    );
    expect(await tvStatus(client, mine.code)).toBe("unbound");
  });

  it("should report unbound for an unknown event code", async () => {
    await seedEvent();
    const client = await authedClient();
    expect(await tvStatus(client, "ZZZZ")).toBe("unbound");
  });
});
