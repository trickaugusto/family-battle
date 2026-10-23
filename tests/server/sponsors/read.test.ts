import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { readSponsors } from "../../../lib/server/read/sponsors";
import { createUploadUrl } from "../../../lib/server/media/sign";

/** O bucket é privado: assinar só gera URL pra um objeto que existe de fato. */
const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

async function uploadLogo(path: string): Promise<void> {
  const ticket = await createUploadUrl(path);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const res = await fetch(`${base}/storage/v1/object/upload/sign/event-media/${ticket.path}?token=${ticket.token}`, {
    method: "PUT",
    headers: { "content-type": "image/jpeg" },
    body: PNG,
  });
  if (!res.ok) throw new Error(`upload falhou: ${res.status} ${await res.text()}`);
}

/**
 * `readSponsors` pela RLS real: a policy entrega pago pra todos e não-pago só
 * pro organizador, então a leitura não precisa decidir isso — ela só agrupa
 * por cota e ordena por nome (ordem estável, pra faixa e carrossel não
 * pularem).
 */

async function seed(client: SupabaseClient, role: string) {
  const uid = await authUid(client);
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', 'checkin') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Pessoa') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role)
     values ('${ev!.id}', '${m!.id}', '${role}') returning id`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${uid}', '${ev!.id}', '${p!.id}', 'participant')`,
  );
  await queryTestDb(
    `insert into sponsors (event_id, name, slogan, tier, paid) values
      ('${ev!.id}', 'Mercadinho do Pai', 'Tem de tudo', 'entrance', true),
      ('${ev!.id}', 'Zeca Pneus', null, 'master', true),
      ('${ev!.id}', 'Ana Doces', null, 'master', true),
      ('${ev!.id}', 'Padaria da Vó', 'O único pão', 'gold', true),
      ('${ev!.id}', 'Bar do Tião', null, 'silver', true),
      ('${ev!.id}', 'Caloteiro Ltda', null, 'gold', false)`,
  );
  return { code, eventId: ev!.id };
}

describe("readSponsors", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should group paid sponsors by tier and order them by name", async () => {
    const client = await authedClient();
    const { code } = await seed(client, "guest");
    const read = await readSponsors(client, code);
    expect(read?.entrance?.name).toBe("Mercadinho do Pai");
    expect(read?.masters.map((s) => s.name)).toEqual(["Ana Doces", "Zeca Pneus"]);
    expect(read?.golds.map((s) => s.name)).toEqual(["Padaria da Vó"]);
    expect(read?.silvers.map((s) => s.name)).toEqual(["Bar do Tião"]);
  });

  it("should hide an unpaid sponsor from a participant", async () => {
    const client = await authedClient();
    const { code } = await seed(client, "guest");
    const read = await readSponsors(client, code);
    expect(read?.all.map((s) => s.name)).not.toContain("Caloteiro Ltda");
  });

  it("should show an unpaid sponsor to the organizer, out of the tier groups", async () => {
    const client = await authedClient();
    const { code } = await seed(client, "admin");
    const read = await readSponsors(client, code);
    expect(read?.all.map((s) => s.name)).toContain("Caloteiro Ltda");
    expect(read?.golds.map((s) => s.name)).toEqual(["Padaria da Vó"]);
  });

  it("should return null for an unknown event", async () => {
    const client = await authedClient();
    await seed(client, "guest");
    expect(await readSponsors(client, "ZZZZ")).toBeNull();
  });

  it("should sign the logo url, because the bucket is private", async () => {
    const client = await authedClient();
    const { code, eventId } = await seed(client, "guest");
    const path = `${eventId}/sponsor-logo/${eventId}.jpg`;
    await queryTestDb(
      `update sponsors set logo_path = '${path}' where event_id = '${eventId}' and tier = 'gold' and paid`,
    );
    await uploadLogo(path);
    const read = await readSponsors(client, code);
    const gold = read?.golds[0];
    expect(gold?.logoUrl).toContain("/storage/v1/object/sign/event-media/");
    expect(gold?.logoUrl).toContain("token=");
  });

  it("should leave the logo url null while there is no logo", async () => {
    const client = await authedClient();
    const { code } = await seed(client, "guest");
    const read = await readSponsors(client, code);
    expect(read?.all.every((s) => s.logoUrl === null)).toBe(true);
  });

  it("should list the three trophies with the sponsor and prize configured", async () => {
    const client = await authedClient();
    const { code, eventId } = await seed(client, "admin");
    const [battle] = await queryTestDb<{ id: string }>(
      `insert into games (event_id, type) values ('${eventId}', 'battle') returning id`,
    );
    const [gold] = await queryTestDb<{ id: string }>(
      `select id from sponsors where event_id = '${eventId}' and tier = 'gold' and paid`,
    );
    await queryTestDb(
      `insert into awards (game_id, kind, sponsor_id, prize_text)
       values ('${battle!.id}', 'best_palate', '${gold!.id}', 'Cesta de pães')`,
    );
    const read = await readSponsors(client, code);
    expect(read?.awards).toEqual([
      { kind: "best_palate", sponsorId: gold!.id, prizeText: "Cesta de pães" },
      { kind: "best_bettor", sponsorId: null, prizeText: null },
      { kind: "fair_judge", sponsorId: null, prizeText: null },
    ]);
  });
});
