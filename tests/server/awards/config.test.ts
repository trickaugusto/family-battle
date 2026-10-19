import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { setAwardConfig } from "../../../lib/server/awards/config";

/**
 * O organizador escolhe, por troféu, qual patrocinador banca e qual é o prêmio.
 * O vencedor é do servidor (Task 7): mexer na configuração nunca toca nele.
 */

const ADMIN_UID = "55555555-5555-4555-8555-555555555555";
const GUEST_UID = "66666666-6666-4666-8666-666666666666";

interface Fixture {
  eventId: string;
  battleId: string;
  sponsorId: string;
  winnerId: string;
}

async function seed(): Promise<Fixture> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', 'setup') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  async function person(name: string, role: string, uid: string): Promise<string> {
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', '${name}') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${m!.id}', '${role}') returning id`,
    );
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind)
       values ('${uid}', '${ev!.id}', '${p!.id}', 'participant')`,
    );
    return p!.id;
  }
  await person("Pat", "admin", ADMIN_UID);
  const winnerId = await person("Lu", "guest", GUEST_UID);
  const [sp] = await queryTestDb<{ id: string }>(
    `insert into sponsors (event_id, name, tier, paid) values ('${ev!.id}', 'Padaria da Vó', 'gold', true) returning id`,
  );
  return { eventId: ev!.id, battleId: battle!.id, sponsorId: sp!.id, winnerId };
}

async function awardRow(battleId: string, kind: string) {
  const [row] = await queryTestDb<{ sponsor_id: string | null; prize_text: string | null; winner_id: string | null }>(
    `select sponsor_id, prize_text, winner_id from awards where game_id = '${battleId}' and kind = '${kind}'`,
  );
  return row;
}

describe("setAwardConfig", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should save the sponsor and the prize of a trophy", async () => {
    const f = await seed();
    const res = await setAwardConfig({
      adminAuthUid: ADMIN_UID,
      kind: "best_palate",
      sponsorId: f.sponsorId,
      prizeText: "Uma cesta de pães",
    });
    expect(res).toEqual({ ok: true });
    const row = await awardRow(f.battleId, "best_palate");
    expect(row?.sponsor_id).toBe(f.sponsorId);
    expect(row?.prize_text).toBe("Uma cesta de pães");
  });

  it("should refuse someone who is not the organizer", async () => {
    const f = await seed();
    const res = await setAwardConfig({ adminAuthUid: GUEST_UID, kind: "best_palate", sponsorId: f.sponsorId, prizeText: null });
    expect(res).toEqual({ ok: false, reason: "forbidden" });
    expect(await awardRow(f.battleId, "best_palate")).toBeUndefined();
  });

  it("should refuse a sponsor from another event", async () => {
    const f = await seed();
    const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('G') returning id`);
    const [other] = await queryTestDb<{ id: string }>(
      `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'outro', '${newCode()}', 'setup') returning id`,
    );
    const [foreign] = await queryTestDb<{ id: string }>(
      `insert into sponsors (event_id, name, tier, paid) values ('${other!.id}', 'Alheio', 'gold', true) returning id`,
    );
    const res = await setAwardConfig({ adminAuthUid: ADMIN_UID, kind: "fair_judge", sponsorId: foreign!.id, prizeText: null });
    expect(res).toEqual({ ok: false, reason: "not_found" });
    void f;
  });

  it("should keep the winner when the configuration changes", async () => {
    const f = await seed();
    await queryTestDb(
      `insert into awards (game_id, kind, winner_id, tiebreak_seed) values ('${f.battleId}', 'best_bettor', '${f.winnerId}', 42)`,
    );
    await setAwardConfig({ adminAuthUid: ADMIN_UID, kind: "best_bettor", sponsorId: f.sponsorId, prizeText: "Vale-pizza" });
    const row = await awardRow(f.battleId, "best_bettor");
    expect(row?.winner_id).toBe(f.winnerId);
    expect(row?.prize_text).toBe("Vale-pizza");
  });

  it("should clear the sponsor and the prize", async () => {
    const f = await seed();
    await setAwardConfig({ adminAuthUid: ADMIN_UID, kind: "fair_judge", sponsorId: f.sponsorId, prizeText: "Algo" });
    await setAwardConfig({ adminAuthUid: ADMIN_UID, kind: "fair_judge", sponsorId: null, prizeText: null });
    const row = await awardRow(f.battleId, "fair_judge");
    expect(row?.sponsor_id).toBeNull();
    expect(row?.prize_text).toBeNull();
  });
});
