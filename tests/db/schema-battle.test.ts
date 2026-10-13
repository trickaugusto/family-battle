import { afterAll, beforeEach, describe, expect, test } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "./helpers";

/**
 * Testes de integração das migrations de batalha, apostas, leilão,
 * patrocínio e troféus (seções 3.2–3.5 do spec).
 */

type Ids = { eventId: string; battleId: string };

async function seedEventWithBattle(): Promise<Ids> {
  const fam = await queryTestDb<{ id: string }>(
    "insert into families(name) values ('F') returning id",
  );
  const ev = await queryTestDb<{ id: string }>(
    `insert into events(family_id, name, code) values ('${fam[0]!.id}', 'ev', '${newCode()}') returning id`,
  );
  const game = await queryTestDb<{ id: string }>(
    `insert into games(event_id, type) values ('${ev[0]!.id}', 'battle') returning id`,
  );
  return { eventId: ev[0]!.id, battleId: game[0]!.id };
}

async function newParticipant(eventId: string, name: string): Promise<string> {
  const fam = await queryTestDb<{ family_id: string }>(
    `select family_id from events where id = '${eventId}'`,
  );
  const mem = await queryTestDb<{ id: string }>(
    `insert into members(family_id, name) values ('${fam[0]!.family_id}', '${name}') returning id`,
  );
  const part = await queryTestDb<{ id: string }>(
    `insert into participants(event_id, member_id, role) values ('${eventId}', '${mem[0]!.id}', 'cook') returning id`,
  );
  return part[0]!.id;
}

async function newDish(battleId: string): Promise<string> {
  const d = await queryTestDb<{ id: string }>(
    `insert into dishes(game_id) values ('${battleId}') returning id`,
  );
  return d[0]!.id;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("ratings", () => {
  test("é único por (voter_id, dish_id)", async () => {
    const { eventId, battleId } = await seedEventWithBattle();
    const voter = await newParticipant(eventId, "Voter");
    const dish = await newDish(battleId);
    const insert = `insert into ratings(game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess) values ('${battleId}', '${voter}', '${dish}', 5, 4, 3, 2, 1)`;
    await queryTestDb(insert);
    await expect(queryTestDb(insert)).rejects.toThrow();
  });

  test("rejeita nota fora de 1..5", async () => {
    const { eventId, battleId } = await seedEventWithBattle();
    const voter = await newParticipant(eventId, "V2");
    const dish = await newDish(battleId);
    await expect(
      queryTestDb(
        `insert into ratings(game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess) values ('${battleId}', '${voter}', '${dish}', 6, 4, 3, 2, 1)`,
      ),
    ).rejects.toThrow();
  });
});

describe("markets", () => {
  test("aceita só os 6 tipos do spec", async () => {
    const { battleId } = await seedEventWithBattle();
    await expect(
      queryTestDb(`insert into markets(game_id, stage, kind) values ('${battleId}', 'qualif', 'xpto')`),
    ).rejects.toThrow();
    await expect(
      queryTestDb(`insert into markets(game_id, stage, kind) values ('${battleId}', 'qualif', 'leader')`),
    ).resolves.toBeTruthy();
  });
});

describe("bets", () => {
  test("stake fora de 10..100 é rejeitado", async () => {
    const { eventId, battleId } = await seedEventWithBattle();
    const bettor = await newParticipant(eventId, "Bettor");
    const market = await queryTestDb<{ id: string }>(
      `insert into markets(game_id, stage, kind) values ('${battleId}', 'qualif', 'leader') returning id`,
    );
    const dish = await newDish(battleId);
    const opt = await queryTestDb<{ id: string }>(
      `insert into market_options(market_id, dish_id) values ('${market[0]!.id}', '${dish}') returning id`,
    );
    await expect(
      queryTestDb(
        `insert into bets(market_id, option_id, participant_id, stake, locked_odd) values ('${market[0]!.id}', '${opt[0]!.id}', '${bettor}', 5, 2.0)`,
      ),
    ).rejects.toThrow();
  });
});

describe("sponsors", () => {
  test("no máximo um sponsor entrance por evento", async () => {
    const { eventId } = await seedEventWithBattle();
    await queryTestDb(
      `insert into sponsors(event_id, name, tier) values ('${eventId}', 'A', 'entrance')`,
    );
    await expect(
      queryTestDb(`insert into sponsors(event_id, name, tier) values ('${eventId}', 'B', 'entrance')`),
    ).rejects.toThrow();
    await expect(
      queryTestDb(`insert into sponsors(event_id, name, tier) values ('${eventId}', 'C', 'gold')`),
    ).resolves.toBeTruthy();
  });
});
