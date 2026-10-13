import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "./helpers";

/**
 * Integration tests for the battle, bets, auction, sponsors and awards
 * migrations (spec sections 3.2–3.5).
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
  it("should be unique per (voter_id, dish_id)", async () => {
    const { eventId, battleId } = await seedEventWithBattle();
    const voter = await newParticipant(eventId, "Voter");
    const dish = await newDish(battleId);
    const insert = `insert into ratings(game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess) values ('${battleId}', '${voter}', '${dish}', 5, 4, 3, 2, 1)`;
    await queryTestDb(insert);
    await expect(queryTestDb(insert)).rejects.toThrow();
  });

  it("should reject a score outside 1..5", async () => {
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
  it("should accept only the six market kinds from the spec", async () => {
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
  it("should reject a stake outside 10..100", async () => {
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
  it("should allow at most one entrance sponsor per event", async () => {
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
