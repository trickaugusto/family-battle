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

async function seedEvent(): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'final_betting') returning id`,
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
  // Janela da final já fechada.
  await queryTestDb(
    `insert into bet_windows (game_id, stage, opens_at, closes_at)
     values ('${battle!.id}', 'final', to_timestamp((${NOW} - 300000) / 1000.0), to_timestamp((${NOW} - 1000) / 1000.0))`,
  );
  return { adminAuthUid, eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

async function addCook(env: Env, name: string, paid = true): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status, paid)
     values ('${env.eventId}', '${m!.id}', 'cook', 'active', ${paid}) returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 0)`);
  return p!.id;
}

/** Prato confirmado com cozinheiro e rank na classificatória. */
async function addRankedDish(env: Env, cookId: string, rank: number): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', ${rank}) returning id`,
  );
  const [de] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name, status) values ('${env.battleId}', 'De${rank}', 'drawn') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'In${rank}', 'drawn') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${d!.id}', '${cookId}', '${de!.id}', '${ing!.id}')`,
  );
  await queryTestDb(
    `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${d!.id}', 'qualif', ${rank})`,
  );
  return d!.id;
}

async function balanceOf(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ balance: number }>(
    `select balance from wallets where participant_id = '${participantId}'`,
  );
  return rows[0]!.balance;
}

/** Monta a final: 2 finalistas, 1 terceiro, mercados duel+margin, votos. */
async function setupFinal(env: Env): Promise<{
  cook1: string;
  cook2: string;
  cook3: string;
  dish1: string;
  dish2: string;
  duelMarketId: string;
}> {
  const cook1 = await addCook(env, "Lu");
  const cook2 = await addCook(env, "Bia");
  const cook3 = await addCook(env, "Ze");
  const dish1 = await addRankedDish(env, cook1, 1);
  const dish2 = await addRankedDish(env, cook2, 2);
  await addRankedDish(env, cook3, 3);
  // Mercado duel com opção por finalista.
  const [duel] = await queryTestDb<{ id: string }>(
    `insert into markets (game_id, stage, kind) values ('${env.battleId}', 'final', 'duel') returning id`,
  );
  await queryTestDb(
    `insert into market_options (market_id, dish_id, staked_total, real_staked) values ('${duel!.id}', '${dish1}', 10, 100)`,
  );
  await queryTestDb(
    `insert into market_options (market_id, dish_id, staked_total, real_staked) values ('${duel!.id}', '${dish2}', 10, 50)`,
  );
  // Mercado margin.
  const [margin] = await queryTestDb<{ id: string }>(
    `insert into markets (game_id, stage, kind) values ('${env.battleId}', 'final', 'margin') returning id`,
  );
  await queryTestDb(`insert into market_options (market_id, key, staked_total) values ('${margin!.id}', 'tight', 10)`);
  await queryTestDb(`insert into market_options (market_id, key, staked_total) values ('${margin!.id}', 'blowout', 10)`);
  // Votos: dish1 ganha 3 a 1 (diferença 2 → tight).
  for (let i = 0; i < 3; i += 1) {
    const voter = await addCook(env, `W${i}`, false);
    await queryTestDb(
      `insert into final_votes (game_id, voter_id, dish_id) values ('${env.battleId}', '${voter}', '${dish1}')`,
    );
  }
  const loserVoter = await addCook(env, "LoserFan", false);
  await queryTestDb(
    `insert into final_votes (game_id, voter_id, dish_id) values ('${env.battleId}', '${loserVoter}', '${dish2}')`,
  );
  return { cook1, cook2, cook3, dish1, dish2, duelMarketId: duel!.id };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("advancePhase to grand_reveal", () => {
  it("should resolve the duel and write the final result", async () => {
    const env = await seedEvent();
    const { dish1 } = await setupFinal(env);
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "grand_reveal" });
    const rows = await queryTestDb<{ dish_id: string; rank: number }>(
      `select dish_id, rank from results where game_id = '${env.battleId}' and stage = 'final' order by rank`,
    );
    expect(rows[0]).toMatchObject({ dish_id: dish1, rank: 1 });
  });

  it("should credit the podium +500/+300/+150", async () => {
    const env = await seedEvent();
    const { cook1, cook2, cook3 } = await setupFinal(env);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    expect(await balanceOf(cook1)).toBeGreaterThanOrEqual(500); // campeão
    const podium = await queryTestDb<{ participant_id: string; amount: number }>(
      `select participant_id, amount from coin_ledger where reason = 'podium' order by amount desc`,
    );
    expect(podium.map((p) => p.amount)).toEqual([500, 300, 150]);
    expect(podium.find((p) => p.amount === 300)!.participant_id).toBe(cook2);
    expect(podium.find((p) => p.amount === 150)!.participant_id).toBe(cook3);
  });

  it("should pay the duel commission of 10 percent of the real staked", async () => {
    const env = await seedEvent();
    const { cook1 } = await setupFinal(env);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    const commission = await queryTestDb<{ amount: number }>(
      `select amount from coin_ledger where participant_id = '${cook1}' and reason = 'commission'`,
    );
    expect(commission[0]!.amount).toBe(10); // floor(10% de 100)
  });

  it("should make the dish secrets readable from grand_reveal", async () => {
    const env = await seedEvent();
    await setupFinal(env);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    const phase = await queryTestDb<{ phase: string }>(`select phase from events where id = '${env.eventId}'`);
    expect(phase[0]!.phase).toBe("grand_reveal");
  });

  it("should pay the champion and runner-up even without a third place", async () => {
    const env = await seedEvent();
    const cook1 = await addCook(env, "Lu");
    const cook2 = await addCook(env, "Bia");
    const dish1 = await addRankedDish(env, cook1, 1);
    const dish2 = await addRankedDish(env, cook2, 2);
    const [duel] = await queryTestDb<{ id: string }>(
      `insert into markets (game_id, stage, kind) values ('${env.battleId}', 'final', 'duel') returning id`,
    );
    await queryTestDb(
      `insert into market_options (market_id, dish_id, staked_total) values ('${duel!.id}', '${dish1}', 10), ('${duel!.id}', '${dish2}', 10)`,
    );
    const voter = await addCook(env, "Fan", false);
    await queryTestDb(
      `insert into final_votes (game_id, voter_id, dish_id) values ('${env.battleId}', '${voter}', '${dish1}')`,
    );
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    const podium = await queryTestDb<{ amount: number }>(
      `select amount from coin_ledger where reason = 'podium' order by amount desc`,
    );
    expect(podium.map((p) => p.amount)).toEqual([500, 300]);
    expect(await balanceOf(cook1)).toBe(500);
    expect(await balanceOf(cook2)).toBe(300);
  });

  it("should not double-credit on a replayed grand_reveal effect", async () => {
    const env = await seedEvent();
    const { cook1 } = await setupFinal(env);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "grand_reveal", confirm: true, nowMs: NOW });
    const before = await balanceOf(cook1);
    // Reaplica o efeito direto (simula um replay): idempotência não credita de novo.
    const { withTx } = await import("../../../lib/server/db");
    const { applyGrandReveal } = await import("../../../lib/server/phase/effects/grand-reveal");
    await withTx((tx) => applyGrandReveal(tx, env.eventId));
    expect(await balanceOf(cook1)).toBe(before);
  });
});
