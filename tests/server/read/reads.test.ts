import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { authedClient, authUid } from "../../rls/helpers";
import { readOdds } from "../../../lib/server/read/odds";
import { driftAt } from "../../../lib/game/drift";
import { baseOddBp } from "../../../lib/game/odds";
import { readWallet } from "../../../lib/server/read/wallet";
import { readVotes } from "../../../lib/server/read/votes";
import { readMe } from "../../../lib/server/read/me";
import { readReveal } from "../../../lib/server/read/reveal";
import { uploadMedia } from "../media/upload";

interface Env {
  code: string;
  eventId: string;
  battleId: string;
  participantId: string;
  marketId: string;
  optionId: string;
}

/** Evento em qualif_betting com um participante vinculado ao cliente dado. */
async function seedBound(client: SupabaseClient, phase: string): Promise<Env> {
  const uid = await authUid(client);
  const code = newCode();
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${code}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${fam!.id}', 'Lu') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${ev!.id}', '${m!.id}', 'guest') returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${ev!.id}', 170)`);
  await queryTestDb(
    `insert into coin_ledger (participant_id, amount, reason) values ('${p!.id}', 100, 'start'), ('${p!.id}', 20, 'vote'), ('${p!.id}', 50, 'cook')`,
  );
  await queryTestDb(
    `insert into bet_windows (game_id, stage, opens_at, closes_at)
     values ('${battle!.id}', 'qualif', now(), now() + interval '10 minutes')`,
  );
  const [market] = await queryTestDb<{ id: string }>(
    `insert into markets (game_id, stage, kind) values ('${battle!.id}', 'qualif', 'leader') returning id`,
  );
  const [dish] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number, dessert_name) values ('${battle!.id}', 'confirmed', 1, 'Pudim') returning id`,
  );
  const [opt] = await queryTestDb<{ id: string }>(
    `insert into market_options (market_id, dish_id, staked_total, real_staked) values ('${market!.id}', '${dish!.id}', 60, 50) returning id`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${uid}', '${ev!.id}', '${p!.id}', 'participant')`,
  );
  return {
    code,
    eventId: ev!.id,
    battleId: battle!.id,
    participantId: p!.id,
    marketId: market!.id,
    optionId: opt!.id,
  };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("readOdds", () => {
  it("should expose the drift of the current interval and when it changes, never the seed", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_betting");
    const SEED = 555_000_111;
    await queryTestDb(`update bet_windows set boost_seed = ${SEED}, opens_at = now() - interval '20 seconds' where game_id = '${env.battleId}'`);
    const odds = await readOdds(client, env.code);
    const opt = odds!.markets[0]!.options[0]!;
    const elapsed = odds!.serverNowMs - odds!.window!.opensAtMs;
    const market = odds!.markets[0]!;
    const base = baseOddBp({
      marketTotal: market.options.reduce((sum, o) => sum + o.stakedTotal, 0),
      optionTotal: opt.stakedTotal,
      slots: market.slots,
    });
    const expected = driftAt(SEED, opt.optionId, elapsed, base);
    expect(opt.driftPct).toBe(expected.pct);
    expect(odds!.window!.driftChangesAtMs).toBe(odds!.window!.opensAtMs + expected.changesAtMs);
    expect(JSON.stringify(odds)).not.toContain(String(SEED));
  });

  it("should not drift without an open window", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_betting");
    await queryTestDb(`update bet_windows set boost_seed = 1, opens_at = now() - interval '20 minutes', closes_at = now() - interval '1 minute' where game_id = '${env.battleId}'`);
    const odds = await readOdds(client, env.code);
    expect(odds!.markets[0]!.options[0]!.driftPct).toBe(0);
    expect(odds!.window!.driftChangesAtMs).toBeNull();
  });

  it("should return the markets, options and window with a server clock", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_betting");
    const odds = await readOdds(client, env.code);
    expect(odds).not.toBeNull();
    expect(odds!.markets.map((m) => m.kind)).toContain("leader");
    const leader = odds!.markets.find((m) => m.kind === "leader")!;
    expect(leader.options.map((o) => o.stakedTotal)).toContain(60);
    expect(odds!.window?.stage).toBe("qualif");
    expect(typeof odds!.serverNowMs).toBe("number");
  });
});

describe("readWallet", () => {
  it("should return the owner balance and ledger", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_betting");
    const wallet = await readWallet(client, env.code);
    expect(wallet!.balance).toBe(170);
    expect(wallet!.ledger).toHaveLength(3);
    expect(wallet!.ledger.map((l) => l.reason)).toContain("vote");
  });
});

describe("readVotes", () => {
  it("should return the questionnaire progress", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "tasting");
    const votes = await readVotes(client, env.code);
    expect(votes!.total).toBe(1); // só o guest (não-admin)
    expect(votes!.voted).toBe(0);
  });
});

describe("readMe", () => {
  it("should return my bet in a market", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_betting");
    await queryTestDb(
      `insert into bets (market_id, option_id, participant_id, stake, locked_odd)
       values ('${env.marketId}', '${env.optionId}', '${env.participantId}', 50, 1.8900)`,
    );
    const me = await readMe(client, env.code, await authUid(client));
    expect(me!.bets).toHaveLength(1);
    expect(me!.bets[0]!.stake).toBe(50);
  });

  it("should expose my own dish even before the check-in confirms it", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "draw_closed");
    const [dessert] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name) values ('${env.battleId}', 'Pudim') returning id`,
    );
    const [ing] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name) values ('${env.battleId}', 'Coco') returning id`,
    );
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin) values ('${env.battleId}', 'pending') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
       values ('${dish!.id}', '${env.participantId}', '${dessert!.id}', '${ing!.id}')`,
    );
    const me = await readMe(client, env.code, await authUid(client));
    expect(me!.ownDishId).toBe(dish!.id);
  });

  it("should sign the photo of my own dish", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "draw_closed");
    const [dessert] = await queryTestDb<{ id: string }>(`insert into desserts (game_id, name) values ('${env.battleId}', 'Pudim') returning id`);
    const [ing] = await queryTestDb<{ id: string }>(`insert into ingredients (game_id, name) values ('${env.battleId}', 'Coco') returning id`);
    const [dish] = await queryTestDb<{ id: string }>(`insert into dishes (game_id, checkin) values ('${env.battleId}', 'pending') returning id`);
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${dish!.id}', '${env.participantId}', '${dessert!.id}', '${ing!.id}')`,
    );
    const path = `${env.eventId}/dish/${dish!.id}.jpg`;
    await queryTestDb(`update dishes set photo_path = '${path}' where id = '${dish!.id}'`);
    await uploadMedia(path);
    const me = await readMe(client, env.code, await authUid(client));
    expect(me!.ownDishPhotoUrl).toContain("token=");
  });

  it("should leave my dish null when I do not cook", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "tasting");
    const me = await readMe(client, env.code, await authUid(client));
    expect(me!.ownDishId).toBeNull();
  });
});

describe("readReveal", () => {
  it("should return the phase and reveal step", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_revealed");
    const reveal = await readReveal(client, env.code);
    expect(reveal!.phase).toBe("qualif_revealed");
    expect(reveal!.revealStep).toBe(0);
  });

  it("should hide the ranking at the suspense sub-step and reveal it after", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_revealed");
    // Resultados já gravados no banco, mas reveal_step ainda em 0 (suspense).
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', 2) returning id`,
    );
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${dish!.id}', 'qualif', 1)`,
    );
    const atSuspense = await readReveal(client, env.code);
    expect(atSuspense!.results).toHaveLength(0);

    await queryTestDb(`update events set reveal_step = 1 where id = '${env.eventId}'`);
    const atFinalists = await readReveal(client, env.code);
    expect(atFinalists!.results.length).toBeGreaterThan(0);
  });

  it("should expose the stored score so the tv can show the nota", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "qualif_revealed");
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', 3) returning id`,
    );
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank, score)
       values ('${env.battleId}', '${dish!.id}', 'qualif', 1, 4.62)`,
    );
    await queryTestDb(`update events set reveal_step = 1 where id = '${env.eventId}'`);
    const reveal = await readReveal(client, env.code);
    expect(reveal!.results[0]!.score).toBeCloseTo(4.62, 2);
  });

  it("should count the final duel votes per dish without exposing a single vote", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "grand_reveal");
    // Dois finalistas e três eleitores: 2 votos num prato, 1 no outro.
    const [dishA] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', 1) returning id`,
    );
    const [dishB] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', 2) returning id`,
    );
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values
        ('${env.battleId}', '${dishA!.id}', 'final', 1),
        ('${env.battleId}', '${dishB!.id}', 'final', 2)`,
    );
    const [fam] = await queryTestDb<{ id: string }>(
      `select family_id as id from events where id = '${env.eventId}'`,
    );
    for (let i = 0; i < 3; i++) {
      const [m] = await queryTestDb<{ id: string }>(
        `insert into members (family_id, name) values ('${fam!.id}', 'V${i}') returning id`,
      );
      const [v] = await queryTestDb<{ id: string }>(
        `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', 'guest') returning id`,
      );
      const dish = i < 2 ? dishA : dishB;
      await queryTestDb(
        `insert into final_votes (game_id, voter_id, dish_id) values ('${env.battleId}', '${v!.id}', '${dish!.id}')`,
      );
    }
    await queryTestDb(`update events set reveal_step = 1 where id = '${env.eventId}'`);
    const reveal = await readReveal(client, env.code);
    const byDish = new Map(reveal!.results.map((r) => [r.dishId, r.votes]));
    expect(byDish.get(dishA!.id)).toBe(2);
    expect(byDish.get(dishB!.id)).toBe(1);
  });

  it("should expose the author name and dessert from grand_reveal", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "grand_reveal");
    const [fam] = await queryTestDb<{ id: string }>(
      `select family_id as id from events where id = '${env.eventId}'`,
    );
    const [cookMember] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', 'Tia Lu') returning id`,
    );
    const [cook] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${cookMember!.id}', 'cook') returning id`,
    );
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number, dessert_name)
       values ('${env.battleId}', 'confirmed', 1, 'Pavlova') returning id`,
    );
    const [dessert] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name) values ('${env.battleId}', 'Pavlova') returning id`,
    );
    const [ingredient] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name) values ('${env.battleId}', 'Morango') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
       values ('${dish!.id}', '${cook!.id}', '${dessert!.id}', '${ingredient!.id}')`,
    );
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${dish!.id}', 'final', 1)`,
    );
    await queryTestDb(`update events set reveal_step = 1 where id = '${env.eventId}'`);
    const reveal = await readReveal(client, env.code);
    const row = reveal!.results.find((r) => r.dishId === dish!.id);
    expect(row!.authorName).toBe("Tia Lu");
    expect(row!.dessert).toBe("Pavlova");
  });

  it("should sign the dessert photo of a revealed dish", async () => {
    const client = await authedClient();
    const env = await seedBound(client, "grand_reveal");
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', 4) returning id`,
    );
    const path = `${env.eventId}/dish/${dish!.id}.jpg`;
    await queryTestDb(`update dishes set photo_path = '${path}' where id = '${dish!.id}'`);
    await uploadMedia(path);
    await queryTestDb(`insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${dish!.id}', 'final', 1)`);
    await queryTestDb(`update events set reveal_step = 1 where id = '${env.eventId}'`);
    const reveal = await readReveal(client, env.code);
    expect(reveal!.results.find((r) => r.dishId === dish!.id)!.photoUrl).toContain("token=");
  });
});
