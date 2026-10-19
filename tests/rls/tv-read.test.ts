import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { authedClient, authUid } from "./helpers";

/**
 * Superfície de leitura da TV (D14). A TV é um device `kind='tv'` com
 * `participant_id` nulo: ela vê o público do evento e **nada** de dinheiro ou
 * de voto de ninguém. Este teste é a trava dessa promessa.
 */

interface Fixture {
  code: string;
  eventId: string;
  battleId: string;
  auctionId: string;
  cookId: string;
}

async function seedEvent(phase: string): Promise<Fixture> {
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(
    `insert into families (name) values ('F') returning id`,
  );
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase)
     values ('${fam!.id}', 'ev', '${code}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [auction] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'auction') returning id`,
  );
  const [mem] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Tia Lu') returning id`,
  );
  const [cook] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role)
     values ('${ev!.id}', '${mem!.id}', 'cook') returning id`,
  );
  await queryTestDb(
    `insert into wallets (participant_id, event_id, balance)
     values ('${cook!.id}', '${ev!.id}', 250)`,
  );
  await queryTestDb(
    `insert into coin_ledger (participant_id, amount, reason)
     values ('${cook!.id}', 250, 'start')`,
  );
  const [dish] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, tasting_number, checkin)
     values ('${battle!.id}', 1, 'confirmed') returning id`,
  );
  await queryTestDb(
    `insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
     values ('${battle!.id}', '${cook!.id}', '${dish!.id}', 5, 5, 5, 5, 1)`,
  );
  await queryTestDb(
    `insert into auction_items (game_id, number, queue_pos, start_bid)
     values ('${auction!.id}', 1, 1, 10)`,
  );
  await queryTestDb(
    `insert into sponsors (event_id, name, tier, paid)
     values ('${ev!.id}', 'Padaria da Vó', 'gold', true),
            ('${ev!.id}', 'Não pagou', 'silver', false)`,
  );
  await queryTestDb(
    `insert into awards (game_id, kind, prize_text) values ('${battle!.id}', 'best_palate', 'Caneca')`,
  );
  await queryTestDb(
    `insert into desserts (game_id, name) values ('${battle!.id}', 'Pudim')`,
  );
  return { code, eventId: ev!.id, battleId: battle!.id, auctionId: auction!.id, cookId: cook!.id };
}

/** Sessão anônima com um device `kind='tv'` no evento, como faz o `/tv/[code]`. */
async function tvSession(eventId: string) {
  const client = await authedClient();
  const uid = await authUid(client);
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind)
     values ('${uid}', '${eventId}', null, 'tv')`,
  );
  return client;
}

/**
 * Três tabelas têm grant por coluna em vez de tabela inteira, pra manter
 * segredo fora do select: `participants` (sem `pin_hash`, migration 0006) e
 * `games`/`bet_windows` (sem as sementes, migration 0010). Nelas `select *` é
 * negado por desenho, inclusive pra um participante.
 */
const COLUMNS: Record<string, string> = {
  participants: "id, role",
  games: "id, event_id, type",
  bet_windows: "id, game_id, stage",
};

async function rowCount(client: Awaited<ReturnType<typeof tvSession>>, table: string): Promise<number> {
  const { data, error } = await client.from(table).select(COLUMNS[table] ?? "*");
  if (error) throw new Error(`${table}: ${error.message}`);
  return data?.length ?? 0;
}

describe("a tv device", () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await testSql.end();
  });

  it("should be denied a bare select where a secret is kept out of the grant", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    for (const table of ["participants", "games", "bet_windows"]) {
      const { error } = await tv.from(table).select("*");
      expect(error?.message, table).toContain("permission denied");
    }
  });

  it("should never read a seed", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    for (const column of ["tasting_seed", "boost_seed", "auction_seed"]) {
      const { error } = await tv.from("games").select(column);
      expect(error, column).not.toBeNull();
    }
  });

  it("should read the event, the roster, the dishes, the awards and the auction items", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    expect(await rowCount(tv, "events")).toBe(1);
    expect(await rowCount(tv, "participants")).toBe(1);
    expect(await rowCount(tv, "members")).toBe(1);
    expect(await rowCount(tv, "games")).toBe(2);
    expect(await rowCount(tv, "dishes")).toBe(1);
    expect(await rowCount(tv, "awards")).toBe(1);
    expect(await rowCount(tv, "auction_items")).toBe(1);
  });

  it("should hide wallets, the ledger, bets, ratings and final votes", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    expect(await rowCount(tv, "wallets")).toBe(0);
    expect(await rowCount(tv, "coin_ledger")).toBe(0);
    expect(await rowCount(tv, "bets")).toBe(0);
    expect(await rowCount(tv, "ratings")).toBe(0);
    expect(await rowCount(tv, "final_votes")).toBe(0);
  });

  it("should hide the pools and the draws", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    expect(await rowCount(tv, "desserts")).toBe(0);
    expect(await rowCount(tv, "ingredients")).toBe(0);
    expect(await rowCount(tv, "draws")).toBe(0);
  });

  it("should show only paid sponsors", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    const { data } = await tv.from("sponsors").select("name, paid");
    expect(data).toEqual([{ name: "Padaria da Vó", paid: true }]);
  });

  it("should read the balance ranking from auction on and nothing before it", async () => {
    const early = await seedEvent("tasting");
    const tvEarly = await tvSession(early.eventId);
    const before = await tvEarly.rpc("balance_ranking", { p_event_id: early.eventId });
    expect(before.data).toEqual([]);

    await resetDb();
    const late = await seedEvent("auction");
    const tvLate = await tvSession(late.eventId);
    const after = await tvLate.rpc("balance_ranking", { p_event_id: late.eventId });
    expect(after.data).toEqual([{ participant_id: late.cookId, name: "Tia Lu", balance: 250 }]);
  });

  it("should not write anything", async () => {
    const f = await seedEvent("auction");
    const tv = await tvSession(f.eventId);
    const ins = await tv.from("auction_items").insert({ game_id: f.auctionId, number: 99, queue_pos: 99 });
    expect(ins.error).not.toBeNull();
    const upd = await tv.from("events").update({ phase: "closed" }).eq("id", f.eventId);
    expect(upd.error).not.toBeNull();
  });
});
