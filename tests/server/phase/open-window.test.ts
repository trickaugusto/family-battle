import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { advancePhase } from "../../../lib/server/phase/advance";

const NOW = 1_700_000_000_000;

interface Env {
  adminAuthUid: string;
  eventId: string;
  familyId: string;
  battleId: string;
}

async function seedEvent(phase: string): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Pat') returning id`,
  );
  const [admin] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${m!.id}', 'admin') returning id`,
  );
  const adminAuthUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${adminAuthUid}', '${ev!.id}', '${admin!.id}', 'participant')`,
  );
  return { adminAuthUid, eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

/** Prato confirmado com número de degustação; rank opcional em results/qualif. */
async function addDish(env: Env, tastingNumber: number, rank?: number): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number, dessert_name)
     values ('${env.battleId}', 'confirmed', ${tastingNumber}, 'Doce ${tastingNumber}') returning id`,
  );
  if (rank !== undefined) {
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${d!.id}', 'qualif', ${rank})`,
    );
  }
  return d!.id;
}

async function advanceTo(env: Env, to: string): Promise<void> {
  const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: to as never, confirm: true, nowMs: NOW });
  if (!result.ok) throw new Error(`advance to ${to} failed: ${JSON.stringify(result)}`);
}

/** Mercados da fase, ordenados em JS pra não depender da ordem do enum. */
async function marketKinds(battleId: string, stage: string): Promise<string[]> {
  const rows = await queryTestDb<{ kind: string }>(
    `select kind from markets where game_id = '${battleId}' and stage = '${stage}'`,
  );
  return rows.map((r) => r.kind).sort();
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("advancePhase to qualif_betting", () => {
  it("should open a qualif window with the config duration", async () => {
    const env = await seedEvent("tasting");
    for (let i = 1; i <= 5; i += 1) await addDish(env, i);
    await advanceTo(env, "qualif_betting");
    const rows = await queryTestDb<{ opens_ms: string; closes_ms: string }>(
      `select (extract(epoch from opens_at) * 1000)::bigint as opens_ms,
              (extract(epoch from closes_at) * 1000)::bigint as closes_ms
       from bet_windows where game_id = '${env.battleId}' and stage = 'qualif'`,
    );
    expect(Number(rows[0]!.opens_ms)).toBe(NOW);
    expect(Number(rows[0]!.closes_ms)).toBe(NOW + 600_000);
  });

  it("should create the four qualif markets when there are 5 or more dishes", async () => {
    const env = await seedEvent("tasting");
    for (let i = 1; i <= 5; i += 1) await addDish(env, i);
    await advanceTo(env, "qualif_betting");
    expect(await marketKinds(env.battleId, "qualif")).toEqual([
      "controversial",
      "lantern",
      "leader",
      "runner_up",
    ]);
  });

  it("should drop the controversial market with fewer than 5 dishes", async () => {
    const env = await seedEvent("tasting");
    for (let i = 1; i <= 4; i += 1) await addDish(env, i);
    await advanceTo(env, "qualif_betting");
    expect(await marketKinds(env.battleId, "qualif")).toEqual(["lantern", "leader", "runner_up"]);
  });

  it("should seed each option with 60 to 120 coins and one option per dish per market", async () => {
    const env = await seedEvent("tasting");
    for (let i = 1; i <= 5; i += 1) await addDish(env, i);
    await advanceTo(env, "qualif_betting");
    const rows = await queryTestDb<{ staked_total: number }>(
      `select mo.staked_total from market_options mo
       join markets m on m.id = mo.market_id
       where m.game_id = '${env.battleId}' and m.kind = 'leader'`,
    );
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.staked_total >= 60 && r.staked_total <= 120)).toBe(true);
    expect(new Set(rows.map((r) => r.staked_total)).size).toBeGreaterThan(1);
  });

  it("should store a boost seed on the window", async () => {
    const env = await seedEvent("tasting");
    for (let i = 1; i <= 5; i += 1) await addDish(env, i);
    await advanceTo(env, "qualif_betting");
    const rows = await queryTestDb<{ boost_seed: number | null }>(
      `select boost_seed from bet_windows where game_id = '${env.battleId}' and stage = 'qualif'`,
    );
    expect(rows[0]!.boost_seed).not.toBeNull();
  });
});

describe("advancePhase to final_betting", () => {
  it("should create duel and margin markets from the two finalists", async () => {
    const env = await seedEvent("final_voting");
    await addDish(env, 1, 1); // finalista 1
    await addDish(env, 2, 2); // finalista 2
    await addDish(env, 3, 3);
    await advanceTo(env, "final_betting");
    expect(await marketKinds(env.battleId, "final")).toEqual(["duel", "margin"]);
    const duelOptions = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from market_options mo
       join markets m on m.id = mo.market_id
       where m.game_id = '${env.battleId}' and m.kind = 'duel'`,
    );
    expect(Number(duelOptions[0]!.n)).toBe(2);
    const marginOptions = await queryTestDb<{ key: string }>(
      `select mo.key from market_options mo
       join markets m on m.id = mo.market_id
       where m.game_id = '${env.battleId}' and m.kind = 'margin'`,
    );
    expect(marginOptions.map((r) => r.key).sort()).toEqual(["blowout", "tight"]);
  });

  it("should open the final window with the config duration", async () => {
    const env = await seedEvent("final_voting");
    await addDish(env, 1, 1);
    await addDish(env, 2, 2);
    await advanceTo(env, "final_betting");
    const rows = await queryTestDb<{ closes_ms: string }>(
      `select (extract(epoch from closes_at) * 1000)::bigint as closes_ms
       from bet_windows where game_id = '${env.battleId}' and stage = 'final'`,
    );
    expect(Number(rows[0]!.closes_ms)).toBe(NOW + 300_000);
  });
});
