import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Mídia do evento (D16): o bucket `event-media` é **privado**. Nada é servido
 * sem URL assinada pelo servidor, e não há policy em `storage.objects` — o
 * servidor é a autoridade. A foto da sobremesa mora em `dishes.photo_path`,
 * que segue a mesma policy do prato (pública a partir de `tasting`).
 */

async function seedDish(phase: string) {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', '${phase}') returning id`,
  );
  const [game] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const [part] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role)
     values ('${ev!.id}', '${mem!.id}', 'cook') returning id`,
  );
  await queryTestDb(
    `insert into dishes (game_id, tasting_number, photo_path)
     values ('${game!.id}', 1, '${ev!.id}/dish/abc.jpg')`,
  );
  return { code, eventId: ev!.id, participantId: part!.id };
}

async function boundClient(eventId: string, participantId: string) {
  const client = await authedClient();
  const uid = await authUid(client);
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${uid}', '${eventId}', '${participantId}', 'participant')`,
  );
  return client;
}

describe("event media", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should expose the dish photo path from tasting on", async () => {
    const f = await seedDish("tasting");
    const client = await boundClient(f.eventId, f.participantId);
    const { data, error } = await client.from("dishes").select("photo_path");
    expect(error).toBeNull();
    expect(data).toEqual([{ photo_path: `${f.eventId}/dish/abc.jpg` }]);
  });

  it("should hide the dish photo path before tasting", async () => {
    const f = await seedDish("checkin");
    const client = await boundClient(f.eventId, f.participantId);
    const { data } = await client.from("dishes").select("photo_path");
    expect(data).toEqual([]);
  });

  it("should create the event-media bucket as private", async () => {
    const rows = await queryTestDb<{ id: string; public: boolean }>(
      `select id, public from storage.buckets where id = 'event-media'`,
    );
    expect(rows).toEqual([{ id: "event-media", public: false }]);
  });

  it("should give anon and authenticated no policy on storage objects", async () => {
    const rows = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from pg_policies
       where schemaname = 'storage' and tablename = 'objects'
         and ('anon' = any(roles) or 'authenticated' = any(roles))`,
    );
    expect(Number(rows[0]!.n)).toBe(0);
  });
});
