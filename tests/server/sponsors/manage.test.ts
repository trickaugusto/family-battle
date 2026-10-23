import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import {
  createSponsor,
  MAX_SPONSORS,
  removeSponsor,
  setSponsorPaid,
  updateSponsor,
} from "../../../lib/server/sponsors/manage";

/**
 * Patrocínio (spec §3.5): só o organizador cadastra, a cota de entrada é
 * exclusiva (1 por evento) e o pagamento é em dinheiro fora do app — o app só
 * registra quem pagou, porque **só patrocinador pago aparece**.
 */

interface Fixture {
  eventId: string;
  adminUid: string;
  guestUid: string;
}

const ADMIN_UID = "33333333-3333-4333-8333-333333333333";
const GUEST_UID = "44444444-4444-4444-8444-444444444444";

async function seed(): Promise<Fixture> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${newCode()}', 'setup') returning id`,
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
  await person("Pat", "admin", ADMIN_UID);
  await person("Lu", "guest", GUEST_UID);
  return { eventId: ev!.id, adminUid: ADMIN_UID, guestUid: GUEST_UID };
}

async function sponsors(eventId: string) {
  return queryTestDb<{ name: string; tier: string; paid: boolean; slogan: string | null }>(
    `select name, tier, paid, slogan from sponsors where event_id = '${eventId}' order by name`,
  );
}

const base = { name: "Padaria da Vó", slogan: "O único pão", tier: "gold" as const, priceCents: 5000 };

describe("sponsors", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should create a sponsor in each tier", async () => {
    const f = await seed();
    for (const tier of ["entrance", "master", "gold", "silver"] as const) {
      const r = await createSponsor({ adminAuthUid: f.adminUid, ...base, name: `P-${tier}`, tier });
      expect(r.ok, tier).toBe(true);
    }
    expect((await sponsors(f.eventId)).map((s) => s.tier).sort()).toEqual([
      "entrance",
      "gold",
      "master",
      "silver",
    ]);
  });

  it("should refuse a second entrance sponsor, because the tier is exclusive", async () => {
    const f = await seed();
    await createSponsor({ adminAuthUid: f.adminUid, ...base, tier: "entrance" });
    const second = await createSponsor({
      adminAuthUid: f.adminUid,
      ...base,
      name: "Outro",
      tier: "entrance",
    });
    expect(second).toEqual({ ok: false, reason: "entrance_taken" });
    expect(await sponsors(f.eventId)).toHaveLength(1);
  });

  it("should refuse anyone who is not the organizer", async () => {
    const f = await seed();
    const r = await createSponsor({ adminAuthUid: f.guestUid, ...base });
    expect(r).toEqual({ ok: false, reason: "forbidden" });
    expect(await sponsors(f.eventId)).toHaveLength(0);
  });

  it("should start every sponsor unpaid, because only a paid one appears", async () => {
    const f = await seed();
    await createSponsor({ adminAuthUid: f.adminUid, ...base });
    expect((await sponsors(f.eventId))[0]!.paid).toBe(false);
  });

  it("should mark a sponsor paid and back to unpaid", async () => {
    const f = await seed();
    const created = await createSponsor({ adminAuthUid: f.adminUid, ...base });
    if (!created.ok) throw new Error("não criou");
    await setSponsorPaid({ adminAuthUid: f.adminUid, sponsorId: created.sponsorId, paid: true });
    expect((await sponsors(f.eventId))[0]!.paid).toBe(true);
    await setSponsorPaid({ adminAuthUid: f.adminUid, sponsorId: created.sponsorId, paid: false });
    expect((await sponsors(f.eventId))[0]!.paid).toBe(false);
  });

  it("should update the name, the slogan and the tier", async () => {
    const f = await seed();
    const created = await createSponsor({ adminAuthUid: f.adminUid, ...base });
    if (!created.ok) throw new Error("não criou");
    const r = await updateSponsor({
      adminAuthUid: f.adminUid,
      sponsorId: created.sponsorId,
      name: "Mercadinho do Pai",
      slogan: null,
      tier: "silver",
      priceCents: null,
    });
    expect(r.ok).toBe(true);
    expect(await sponsors(f.eventId)).toEqual([
      { name: "Mercadinho do Pai", tier: "silver", paid: false, slogan: null },
    ]);
  });

  it("should refuse to update into a taken entrance tier", async () => {
    const f = await seed();
    await createSponsor({ adminAuthUid: f.adminUid, ...base, name: "Entrada", tier: "entrance" });
    const other = await createSponsor({ adminAuthUid: f.adminUid, ...base, name: "Ouro" });
    if (!other.ok) throw new Error("não criou");
    const r = await updateSponsor({
      adminAuthUid: f.adminUid,
      sponsorId: other.sponsorId,
      name: "Ouro",
      slogan: null,
      tier: "entrance",
      priceCents: null,
    });
    expect(r).toEqual({ ok: false, reason: "entrance_taken" });
  });

  it("should remove a sponsor", async () => {
    const f = await seed();
    const created = await createSponsor({ adminAuthUid: f.adminUid, ...base });
    if (!created.ok) throw new Error("não criou");
    const r = await removeSponsor({ adminAuthUid: f.adminUid, sponsorId: created.sponsorId });
    expect(r.ok).toBe(true);
    expect(await sponsors(f.eventId)).toHaveLength(0);
  });

  it("should refuse to touch a sponsor from another event", async () => {
    const mine = await seed();
    const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('G') returning id`);
    const [other] = await queryTestDb<{ id: string }>(
      `insert into events (family_id, name, code, phase)
       values ('${fam!.id}', 'outro', '${newCode()}', 'setup') returning id`,
    );
    const [alien] = await queryTestDb<{ id: string }>(
      `insert into sponsors (event_id, name, tier) values ('${other!.id}', 'Alheio', 'gold') returning id`,
    );
    const r = await removeSponsor({ adminAuthUid: mine.adminUid, sponsorId: alien!.id });
    expect(r).toEqual({ ok: false, reason: "not_found" });
    const still = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from sponsors where id = '${alien!.id}'`,
    );
    expect(Number(still[0]!.n)).toBe(1);
  });

  it("should refuse more sponsors than the limit", async () => {
    const f = await seed();
    for (let i = 0; i < MAX_SPONSORS; i += 1) {
      const r = await createSponsor({ adminAuthUid: f.adminUid, ...base, name: `P${i}`, tier: "silver" });
      expect(r.ok, `nº ${i}`).toBe(true);
    }
    const over = await createSponsor({ adminAuthUid: f.adminUid, ...base, name: "Sobrando", tier: "silver" });
    expect(over).toEqual({ ok: false, reason: "limit" });
  });
});
