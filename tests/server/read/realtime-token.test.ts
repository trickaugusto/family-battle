import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { anonClient, authedClient, authUid } from "../../rls/helpers";
import { readRealtimeToken, realtimeTokenResponse } from "../../../lib/server/read/realtime-token";

async function seedEvent(): Promise<{ code: string; eventId: string }> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${code}', 'tasting') returning id`,
  );
  return { code, eventId: ev!.id };
}

async function bindTv(uid: string, eventId: string): Promise<void> {
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${uid}', '${eventId}', null, 'tv')`,
  );
}

beforeEach(resetDb);
afterAll(async () => {
  await testSql.end();
});

describe("readRealtimeToken", () => {
  it("should return the session token to a device of the event", async () => {
    const ev = await seedEvent();
    const client = await authedClient();
    await bindTv(await authUid(client), ev.eventId);
    const { data } = await client.auth.getSession();

    const result = await readRealtimeToken(client, ev.code);

    expect(result).toEqual({
      ok: true,
      token: data.session!.access_token,
      expiresAtMs: data.session!.expires_at! * 1000,
    });
  });

  it("should refuse a session of another event", async () => {
    const mine = await seedEvent();
    const other = await seedEvent();
    const client = await authedClient();
    await bindTv(await authUid(client), mine.eventId);

    expect(await readRealtimeToken(client, other.code)).toEqual({ ok: false, status: 403 });
  });

  it("should refuse a request without a session", async () => {
    const ev = await seedEvent();

    expect(await readRealtimeToken(anonClient(), ev.code)).toEqual({ ok: false, status: 401 });
  });
});

describe("realtimeTokenResponse", () => {
  it("should not cache the response", () => {
    const ok = realtimeTokenResponse({ ok: true, token: "t", expiresAtMs: 1 });
    const refused = realtimeTokenResponse({ ok: false, status: 403 });

    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect(refused.status).toBe(403);
  });
});
