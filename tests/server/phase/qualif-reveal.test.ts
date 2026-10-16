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
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'qualif_betting') returning id`,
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
  // Janela já fechada (now >= closes), senão qualif_revealed é bloqueado.
  await queryTestDb(
    `insert into bet_windows (game_id, stage, opens_at, closes_at)
     values ('${battle!.id}', 'qualif', to_timestamp((${NOW} - 600000) / 1000.0), to_timestamp((${NOW} - 1000) / 1000.0))`,
  );
  return { adminAuthUid, eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

async function addVoter(env: Env, name: string): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', 'guest') returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 100)`);
  return p!.id;
}

/** Prato confirmado com cozinheiro, número e opções do palpite (posição 1 = certa). */
async function addDish(env: Env, cookId: string, tastingNumber: number): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number, dessert_name)
     values ('${env.battleId}', 'confirmed', ${tastingNumber}, 'Doce ${tastingNumber}') returning id`,
  );
  const [dessert] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name, status) values ('${env.battleId}', 'De-${d!.id}', 'drawn') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'Secret-${d!.id}', 'drawn') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${d!.id}', '${cookId}', '${dessert!.id}', '${ing!.id}')`,
  );
  // 4 opções do palpite; a posição 1 recebe o nome do ingrediente secreto (a certa).
  await queryTestDb(
    `insert into dish_guess_options (dish_id, position, ingredient_name) values ('${d!.id}', 1, 'Secret-${d!.id}')`,
  );
  for (let pos = 2; pos <= 4; pos += 1) {
    await queryTestDb(
      `insert into dish_guess_options (dish_id, position, ingredient_name) values ('${d!.id}', ${pos}, 'Wrong${pos}-${d!.id}')`,
    );
  }
  return d!.id;
}

async function addRating(
  env: Env,
  voterId: string,
  dishId: string,
  tasty: number,
  ingredientGuess: number,
): Promise<void> {
  await queryTestDb(
    `insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
     values ('${env.battleId}', '${voterId}', '${dishId}', ${tasty}, ${tasty}, ${tasty}, ${tasty}, ${ingredientGuess})`,
  );
}

async function marketOption(battleId: string, kind: string): Promise<{ marketId: string; options: { id: string; dishId: string | null }[] }> {
  const [market] = await queryTestDb<{ id: string }>(
    `select id from markets where game_id = '${battleId}' and kind = '${kind}'`,
  );
  const opts = await queryTestDb<{ id: string; dish_id: string | null }>(
    `select id, dish_id from market_options where market_id = '${market!.id}'`,
  );
  return { marketId: market!.id, options: opts.map((o) => ({ id: o.id, dishId: o.dish_id })) };
}

/** Monta 3 pratos, mercados leader/runner_up/lantern e as notas que ordenam A>B>C. */
async function setupRankedBattle(env: Env): Promise<{ dishes: string[]; voters: string[] }> {
  const cookA = await addVoter(env, "CookA");
  const cookB = await addVoter(env, "CookB");
  const cookC = await addVoter(env, "CookC");
  const dishA = await addDish(env, cookA, 1);
  const dishB = await addDish(env, cookB, 2);
  const dishC = await addDish(env, cookC, 3);
  const v1 = await addVoter(env, "V1");
  const v2 = await addVoter(env, "V2");
  const v3 = await addVoter(env, "V3");
  // A alto, B médio, C baixo (notas iguais de todos pra ranking determinístico).
  for (const v of [v1, v2, v3]) {
    await addRating(env, v, dishA, 5, 1); // acerta o ingrediente (posição 1)
    await addRating(env, v, dishB, 3, 2);
    await addRating(env, v, dishC, 1, 2);
  }
  // Mercados ligados com opção por prato.
  for (const kind of ["leader", "runner_up", "lantern"]) {
    const [market] = await queryTestDb<{ id: string }>(
      `insert into markets (game_id, stage, kind) values ('${env.battleId}', 'qualif', '${kind}') returning id`,
    );
    for (const d of [dishA, dishB, dishC]) {
      await queryTestDb(
        `insert into market_options (market_id, dish_id, staked_total) values ('${market!.id}', '${d}', 10)`,
      );
    }
  }
  return { dishes: [dishA, dishB, dishC], voters: [v1, v2, v3] };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("advancePhase to qualif_revealed", () => {
  it("should rank the dishes and store results with a tiebreak seed", async () => {
    const env = await seedEvent();
    const { dishes } = await setupRankedBattle(env);
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "qualif_revealed", confirm: true, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "qualif_revealed" });
    const ranks = await queryTestDb<{ dish_id: string; rank: number; tiebreak_seed: number | null }>(
      `select dish_id, rank, tiebreak_seed from results where game_id = '${env.battleId}' and stage = 'qualif' order by rank`,
    );
    expect(ranks.map((r) => r.dish_id)).toEqual([dishes[0], dishes[1], dishes[2]]);
    expect(ranks.every((r) => r.tiebreak_seed !== null)).toBe(true);
  });

  it("should pay a winning leader bet and settle the market", async () => {
    const env = await seedEvent();
    const { dishes } = await setupRankedBattle(env);
    const bettor = await addVoter(env, "Bettor");
    const leader = await marketOption(env.battleId, "leader");
    const winOption = leader.options.find((o) => o.dishId === dishes[0])!;
    // Aposta 50 @ 2x travada no líder correto.
    await queryTestDb(
      `insert into bets (market_id, option_id, participant_id, stake, locked_odd)
       values ('${leader.marketId}', '${winOption.id}', '${bettor}', 50, 2.0000)`,
    );
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "qualif_revealed", confirm: true, nowMs: NOW });
    const bets = await queryTestDb<{ payout: number }>(
      `select payout from bets where participant_id = '${bettor}'`,
    );
    expect(bets[0]!.payout).toBe(100); // floor(50 × 2)
    const wallet = await queryTestDb<{ balance: number }>(
      `select balance from wallets where participant_id = '${bettor}'`,
    );
    expect(wallet[0]!.balance).toBe(200); // 100 inicial + 100 pago
    const settled = await queryTestDb<{ settled_at: string | null }>(
      `select settled_at from markets where id = '${leader.marketId}'`,
    );
    expect(settled[0]!.settled_at).not.toBeNull();
  });

  it("should credit the ingredient hits in a single line per voter", async () => {
    const env = await seedEvent();
    const { voters } = await setupRankedBattle(env);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "qualif_revealed", confirm: true, nowMs: NOW });
    // Cada votante acertou só o ingrediente do dishA (posição 1) → +10, uma linha.
    const ledger = await queryTestDb<{ amount: number; n: string }>(
      `select amount, (select count(*) from coin_ledger where participant_id = '${voters[0]}' and reason = 'ingredient_hit')::text as n
       from coin_ledger where participant_id = '${voters[0]}' and reason = 'ingredient_hit'`,
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0]!.amount).toBe(10);
    expect(Number(ledger[0]!.n)).toBe(1);
  });
});
