import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { attachMedia, resolveUploadPath } from "../../../lib/server/media/attach";
import { mediaPath } from "../../../lib/server/media/paths";

/**
 * Posse da foto (D16): o servidor decide o caminho e confere o dono. O cliente
 * nunca escolhe onde grava, então não existe "subir foto no presente de
 * outro" nem "trocar o logo sem ser organizador".
 */

const ADMIN = "55555555-5555-4555-8555-555555555555";
const OWNER = "66666666-6666-4666-8666-666666666666";
const OTHER = "77777777-7777-4777-8777-777777777777";

interface Fixture {
  eventId: string;
  sponsorId: string;
  itemId: string;
  dishId: string;
  ownerId: string;
}

async function seed(): Promise<Fixture> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', 'auction') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [auction] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'auction') returning id`,
  );
  async function person(name: string, role: string, uid: string): Promise<string> {
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', '${name}') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role)
       values ('${ev!.id}', '${m!.id}', '${role}') returning id`,
    );
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${uid}', '${ev!.id}', '${p!.id}', 'participant')`,
    );
    return p!.id;
  }
  await person("Pat", "admin", ADMIN);
  const ownerId = await person("Lu", "cook", OWNER);
  await person("Zé", "guest", OTHER);

  const [sponsor] = await queryTestDb<{ id: string }>(
    `insert into sponsors (event_id, name, tier) values ('${ev!.id}', 'Padaria', 'gold') returning id`,
  );
  const [item] = await queryTestDb<{ id: string }>(
    `insert into auction_items (game_id, number, queue_pos, status, owner_id, buyer_id, price)
     values ('${auction!.id}', 1, 1, 'sold', '${ownerId}', '${ownerId}', 40) returning id`,
  );
  const [dish] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, tasting_number) values ('${battle!.id}', 1) returning id`,
  );
  const [dessert] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name) values ('${battle!.id}', 'Pudim') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name) values ('${battle!.id}', 'Café') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
     values ('${dish!.id}', '${ownerId}', '${dessert!.id}', '${ing!.id}')`,
  );
  return { eventId: ev!.id, sponsorId: sponsor!.id, itemId: item!.id, dishId: dish!.id, ownerId };
}

describe("media ownership", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should let the organizer attach a sponsor logo", async () => {
    const f = await seed();
    const target = { kind: "sponsor-logo" as const, id: f.sponsorId };
    expect(await resolveUploadPath(ADMIN, target)).toEqual({
      ok: true,
      path: mediaPath(f.eventId, "sponsor-logo", f.sponsorId),
    });
    expect((await attachMedia(ADMIN, target)).ok).toBe(true);
    const rows = await queryTestDb<{ logo_path: string }>(
      `select logo_path from sponsors where id = '${f.sponsorId}'`,
    );
    expect(rows[0]!.logo_path).toBe(mediaPath(f.eventId, "sponsor-logo", f.sponsorId));
  });

  it("should refuse a sponsor logo from someone who is not the organizer", async () => {
    const f = await seed();
    const target = { kind: "sponsor-logo" as const, id: f.sponsorId };
    expect(await resolveUploadPath(OWNER, target)).toEqual({ ok: false, reason: "forbidden" });
    expect(await attachMedia(OWNER, target)).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should let the owner attach the photo of their gift", async () => {
    const f = await seed();
    const target = { kind: "gift" as const, id: f.itemId };
    expect((await attachMedia(OWNER, target)).ok).toBe(true);
    const rows = await queryTestDb<{ opened_photo_path: string }>(
      `select opened_photo_path from auction_items where id = '${f.itemId}'`,
    );
    expect(rows[0]!.opened_photo_path).toBe(mediaPath(f.eventId, "gift", f.itemId));
  });

  it("should refuse a gift photo from someone who does not own the gift", async () => {
    const f = await seed();
    const target = { kind: "gift" as const, id: f.itemId };
    expect(await attachMedia(OTHER, target)).toEqual({ ok: false, reason: "forbidden" });
    expect(await attachMedia(ADMIN, target)).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should let the cook attach the photo of their dessert", async () => {
    const f = await seed();
    const target = { kind: "dish" as const, id: f.dishId };
    expect((await attachMedia(OWNER, target)).ok).toBe(true);
    const rows = await queryTestDb<{ photo_path: string }>(
      `select photo_path from dishes where id = '${f.dishId}'`,
    );
    expect(rows[0]!.photo_path).toBe(mediaPath(f.eventId, "dish", f.dishId));
  });

  it("should let the organizer attach the photo of a dish of their event", async () => {
    const f = await seed();
    const target = { kind: "dish" as const, id: f.dishId };
    expect(await resolveUploadPath(ADMIN, target)).toEqual({
      ok: true,
      path: mediaPath(f.eventId, "dish", f.dishId),
    });
    expect((await attachMedia(ADMIN, target)).ok).toBe(true);
    const rows = await queryTestDb<{ photo_path: string }>(
      `select photo_path from dishes where id = '${f.dishId}'`,
    );
    expect(rows[0]!.photo_path).toBe(mediaPath(f.eventId, "dish", f.dishId));
  });

  it("should refuse a dish photo from the organizer of another event", async () => {
    const f = await seed();
    const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('G') returning id`);
    const [other] = await queryTestDb<{ id: string }>(
      `insert into events (family_id, name, code, phase)
       values ('${fam!.id}', 'outro', '${newCode()}', 'checkin') returning id`,
    );
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', 'Outro admin') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role) values ('${other!.id}', '${m!.id}', 'admin') returning id`,
    );
    const otherAdmin = "99999999-9999-4999-8999-999999999999";
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${otherAdmin}', '${other!.id}', '${p!.id}', 'participant')`,
    );
    const target = { kind: "dish" as const, id: f.dishId };
    expect(await resolveUploadPath(otherAdmin, target)).toEqual({ ok: false, reason: "forbidden" });
    expect(await attachMedia(otherAdmin, target)).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should refuse a dish photo from someone who is not the cook", async () => {
    const f = await seed();
    const target = { kind: "dish" as const, id: f.dishId };
    expect(await attachMedia(OTHER, target)).toEqual({ ok: false, reason: "forbidden" });
  });

  it("should refuse a target from another event", async () => {
    const mine = await seed();
    const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('G') returning id`);
    const [other] = await queryTestDb<{ id: string }>(
      `insert into events (family_id, name, code, phase)
       values ('${fam!.id}', 'outro', '${newCode()}', 'auction') returning id`,
    );
    const [alien] = await queryTestDb<{ id: string }>(
      `insert into sponsors (event_id, name, tier) values ('${other!.id}', 'Alheio', 'gold') returning id`,
    );
    expect(await attachMedia(ADMIN, { kind: "sponsor-logo", id: alien!.id })).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(mine.eventId).not.toBe(other!.id);
  });

  it("should refuse an unknown target", async () => {
    await seed();
    const ghost = "88888888-8888-4888-8888-888888888888";
    expect(await attachMedia(ADMIN, { kind: "sponsor-logo", id: ghost })).toEqual({
      ok: false,
      reason: "forbidden",
    });
  });
});
