import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { parseGameConfig } from "../../../lib/game/config";
import { minDessertPool, minIngredientPool } from "../../../lib/game/draw";
import { listPublicTables, newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { createEvent } from "../../../lib/server/events/create-event";
import { createRehearsal, deleteRehearsal, REHEARSAL_CODE } from "../../../lib/server/events/rehearsal";
import { MEDIA_BUCKET, mediaPath } from "../../../lib/server/media/paths";
import { createServiceClient } from "../../../lib/server/supabase/service-client";
import { uploadMedia } from "../media/upload";

const PIN = "246810";

async function rowsLeft(): Promise<Record<string, number>> {
  const left: Record<string, number> = {};
  for (const table of await listPublicTables()) {
    const [row] = await queryTestDb<{ n: number }>(`select count(*)::int as n from public."${table}"`);
    if (row!.n > 0) left[table] = row!.n;
  }
  return left;
}

beforeEach(resetDb);
afterAll(async () => {
  await testSql.end();
});

describe("createRehearsal", () => {
  it("should create the TEST event with one-minute betting windows", async () => {
    const { eventId } = await createRehearsal(PIN);

    const [ev] = await queryTestDb<{ code: string; phase: string; config: unknown }>(
      `select code, phase, config from events where id = '${eventId}'`,
    );
    expect(ev!.code).toBe(REHEARSAL_CODE);
    expect(ev!.phase).toBe("setup");
    const config = parseGameConfig(ev!.config);
    expect(config.windows).toEqual({ qualifMs: 60_000, finalMs: 60_000 });
    expect(config.coins.start).toBe(100);

    const [admin] = await queryTestDb<{ name: string; has_pin: boolean }>(
      `select m.name, p.pin_hash is not null as has_pin
       from participants p join members m on m.id = p.member_id
       where p.event_id = '${eventId}' and p.role = 'admin'`,
    );
    expect(admin).toEqual({ name: "Ensaio", has_pin: true });
  });

  it("should seed enough pools for the draw", async () => {
    const { eventId } = await createRehearsal(PIN);

    const [pools] = await queryTestDb<{ desserts: number; ingredients: number }>(
      `select (select count(*)::int from desserts d join games g on g.id = d.game_id where g.event_id = '${eventId}') as desserts,
              (select count(*)::int from ingredients i join games g on g.id = i.game_id where g.event_id = '${eventId}') as ingredients`,
    );
    // Uma mesa de ensaio com até 8 cozinheiros sorteia sem faltar opção.
    expect(pools!.desserts).toBeGreaterThanOrEqual(minDessertPool(8));
    expect(pools!.ingredients).toBeGreaterThanOrEqual(minIngredientPool(8));
  });

  it("should refuse to create TEST twice", async () => {
    await createRehearsal(PIN);

    await expect(createRehearsal(PIN)).rejects.toThrow(/já existe/);
  });
});

describe("deleteRehearsal", () => {
  it("should delete the TEST event and everything under it", async () => {
    const { eventId } = await createRehearsal(PIN);
    const path = mediaPath(eventId, "dish", crypto.randomUUID());
    await uploadMedia(path);

    await deleteRehearsal(REHEARSAL_CODE);

    expect(await rowsLeft()).toEqual({});
    const { data } = await createServiceClient().storage.from(MEDIA_BUCKET).list(`${eventId}/dish`);
    expect(data ?? []).toEqual([]);
  });

  it("should refuse to delete an event other than TEST", async () => {
    const code = newCode();
    await createEvent({ familyName: "F", eventName: "Natal", code, adminName: "A" });

    await expect(deleteRehearsal(code)).rejects.toThrow(/só apaga o TEST/);
    const [ev] = await queryTestDb<{ n: number }>(`select count(*)::int as n from events where code = '${code}'`);
    expect(ev!.n).toBe(1);
  });
});
