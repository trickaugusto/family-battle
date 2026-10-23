import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { readClosing } from "../../../lib/server/read/closing";
import { addPerson, addSoldItem, seedAuctionEvent, type AuctionEnv } from "../auction/fixtures";

/**
 * Encerramento na TV (regras § Encerramento): ranking de diversão, presente
 * mais caro, troféus com patrocinador e prêmio, saldos finais e o pote.
 * O pote aparece em qualquer fase (as cenas de odds e revelação também o
 * mostram); o resto só existe a partir do leilão.
 */

beforeEach(resetDb);
afterAll(async () => {
  await testSql.end();
});

async function codeOf(eventId: string): Promise<string> {
  const rows = await queryTestDb<{ code: string }>(`select code from events where id = '${eventId}'`);
  return rows[0]!.code;
}

async function paidCooks(env: AuctionEnv, n: number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const p = await addPerson(env, `Cook${i}`, "cook", 0);
    await queryTestDb(`update participants set paid = true where id = '${p.id}'`);
    ids.push(p.id);
  }
  return ids;
}

async function setup(phase: string) {
  const client = await authedClient();
  const env = await seedAuctionEvent(phase, 100);
  const me = await addPerson(env, "Tia Ana", "guest", 250, await authUid(client));
  const bia = await addPerson(env, "Bia", "guest", 30);
  return { client, env, me, bia, code: await codeOf(env.eventId) };
}

describe("readClosing", () => {
  it("should report the richest and the poorest only once closed", async () => {
    const { client, env, code } = await setup("auction");
    expect((await readClosing(client, code))!.richest).toBeNull();
    await queryTestDb(`update events set phase = 'closed' where id = '${env.eventId}'`);
    const read = await readClosing(client, code);
    expect(read!.richest).toEqual({ name: "Tia Ana", balance: 250 });
    expect(read!.poorest).toEqual({ name: "Bia", balance: 30 });
    // D21: o organizador não entra no saldo final nem em mais rico/mais pobre.
    expect(read!.balances.map((b) => b.name)).toEqual(["Tia Ana", "Bia"]);
  });

  it("should report the most expensive gift with its registered name", async () => {
    const { client, env, me, bia, code } = await setup("closed");
    await addSoldItem(env, 1, bia.id, { price: 40 });
    await addSoldItem(env, 2, me.id, { price: 120, name: "um kit de canetas" });
    const read = await readClosing(client, code);
    expect(read!.topGift).toMatchObject({ number: 2, price: 120, buyerName: "Tia Ana", openedName: "um kit de canetas" });
    expect(read!.counts.sold).toBe(2);
  });

  it("should count the resales", async () => {
    const { client, env, me, bia, code } = await setup("closed");
    const item = await addSoldItem(env, 1, bia.id, { price: 40 });
    await queryTestDb(`insert into resales (item_id, seller_id, buyer_id, price) values ('${item}', '${bia.id}', '${me.id}', 60)`);
    expect((await readClosing(client, code))!.counts.resales).toBe(1);
  });

  it("should list the three trophies with winner, sponsor and prize", async () => {
    const { client, env, me, code } = await setup("closed");
    const [sp] = await queryTestDb<{ id: string }>(
      `insert into sponsors (event_id, name, tier, paid) values ('${env.eventId}', 'Padaria da Vó', 'gold', true) returning id`,
    );
    await queryTestDb(
      `insert into awards (game_id, kind, winner_id, sponsor_id, prize_text)
       values ('${env.battleId}', 'best_palate', '${me.id}', '${sp!.id}', 'Cesta de pães')`,
    );
    const read = await readClosing(client, code);
    expect(read!.awards).toEqual([
      { kind: "best_palate", title: "Paladar de ouro", winnerName: "Tia Ana", sponsorName: "Padaria da Vó", prizeText: "Cesta de pães" },
      { kind: "best_bettor", title: "Rei/rainha da aposta", winnerName: null, sponsorName: null, prizeText: null },
      { kind: "fair_judge", title: "Jurado justo", winnerName: null, sponsorName: null, prizeText: null },
    ]);
  });

  it("should split the pot from the paid cooks", async () => {
    const { client, env, code } = await setup("tasting");
    await paidCooks(env, 3);
    const unpaid = await addPerson(env, "Fulano", "cook", 0);
    void unpaid;
    expect((await readClosing(client, code))!.pot).toEqual({ potCents: 3000, firstCents: 2000, secondCents: 1000 });
  });

  it("should return a null pot with fewer than two paid cooks", async () => {
    const { client, env, code } = await setup("closed");
    await paidCooks(env, 1);
    expect((await readClosing(client, code))!.pot).toBeNull();
  });

  it("should hide everything but the pot before the auction", async () => {
    const { client, env, me, code } = await setup("grand_reveal");
    await paidCooks(env, 2);
    await addSoldItem(env, 1, me.id, { price: 50 });
    await queryTestDb(`insert into awards (game_id, kind, winner_id) values ('${env.battleId}', 'best_palate', '${me.id}')`);
    const read = await readClosing(client, code);
    expect(read).toMatchObject({
      phase: "grand_reveal",
      counts: { sold: 0, resales: 0 },
      richest: null,
      poorest: null,
      topGift: null,
      awards: [],
      balances: [],
    });
    expect(read!.pot).not.toBeNull();
  });

  it("should return null for an unknown event", async () => {
    const { client } = await setup("closed");
    expect(await readClosing(client, "ZZZZ")).toBeNull();
  });
});
