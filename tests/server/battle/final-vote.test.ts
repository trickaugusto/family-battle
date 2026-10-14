import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { saveFinalVote } from "../../../lib/server/battle/final-vote";

interface Env {
  eventId: string;
  familyId: string;
  battleId: string;
  dish1: string;
  dish2: string;
}

async function seedEvent(phase: string): Promise<Env> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const dish1 = await addFinalist(battle!.id, fam!.id, ev!.id, "Cook1", 1);
  const dish2 = await addFinalist(battle!.id, fam!.id, ev!.id, "Cook2", 2);
  return { eventId: ev!.id, familyId: fam!.id, battleId: battle!.id, dish1, dish2 };
}

async function addFinalist(
  battleId: string,
  familyId: string,
  eventId: string,
  name: string,
  rank: number,
): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role, cook_status) values ('${eventId}', '${m!.id}', 'cook', 'active') returning id`,
  );
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number) values ('${battleId}', 'confirmed', ${rank}) returning id`,
  );
  const [de] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name, status) values ('${battleId}', 'De${rank}', 'drawn') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name, status) values ('${battleId}', 'In${rank}', 'drawn') returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${d!.id}', '${p!.id}', '${de!.id}', '${ing!.id}')`,
  );
  await queryTestDb(`insert into results (game_id, dish_id, stage, rank) values ('${battleId}', '${d!.id}', 'qualif', ${rank})`);
  return d!.id;
}

async function addVoter(env: Env, name: string): Promise<{ participantId: string; authUid: string }> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', 'guest') returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 0)`);
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
  );
  return { participantId: p!.id, authUid };
}

/** Devolve o authUid do cozinheiro de um prato finalista. */
async function cookAuthUid(env: Env, dishId: string): Promise<string> {
  const [row] = await queryTestDb<{ cook_id: string }>(
    `select cook_id from dish_secrets where dish_id = '${dishId}'`,
  );
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${row!.cook_id}', 'participant')`,
  );
  return authUid;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("saveFinalVote", () => {
  it("should refuse the admin", async () => {
    const env = await seedEvent("final_voting");
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${env.familyId}', 'Admin') returning id`,
    );
    const [p] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', 'admin') returning id`,
    );
    const authUid = randomUUID();
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
    );
    const result = await saveFinalVote({ authUid, dishId: env.dish1 });
    expect(result).toEqual({ ok: false, reason: "admin_cannot_vote" });
  });

  it("should store a vote during final_voting", async () => {
    const env = await seedEvent("final_voting");
    const voter = await addVoter(env, "Lu");
    const result = await saveFinalVote({ authUid: voter.authUid, dishId: env.dish1 });
    expect(result).toEqual({ ok: true });
    const rows = await queryTestDb<{ dish_id: string }>(
      `select dish_id from final_votes where voter_id = '${voter.participantId}'`,
    );
    expect(rows[0]!.dish_id).toBe(env.dish1);
  });

  it("should overwrite the voter's previous final vote", async () => {
    const env = await seedEvent("final_voting");
    const voter = await addVoter(env, "Lu");
    await saveFinalVote({ authUid: voter.authUid, dishId: env.dish1 });
    await saveFinalVote({ authUid: voter.authUid, dishId: env.dish2 });
    const rows = await queryTestDb<{ dish_id: string; n: string }>(
      `select dish_id, (select count(*) from final_votes where voter_id = '${voter.participantId}')::text as n
       from final_votes where voter_id = '${voter.participantId}'`,
    );
    expect(rows[0]!.dish_id).toBe(env.dish2);
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it("should refuse a finalist voting", async () => {
    const env = await seedEvent("final_voting");
    const finalistAuth = await cookAuthUid(env, env.dish1);
    const result = await saveFinalVote({ authUid: finalistAuth, dishId: env.dish2 });
    expect(result).toEqual({ ok: false, reason: "finalist_cannot_vote" });
  });

  it("should refuse a vote for a non-finalist dish", async () => {
    const env = await seedEvent("final_voting");
    const voter = await addVoter(env, "Lu");
    const result = await saveFinalVote({ authUid: voter.authUid, dishId: randomUUID() });
    expect(result).toEqual({ ok: false, reason: "not_finalist" });
  });

  it("should refuse outside final_voting", async () => {
    const env = await seedEvent("final_betting");
    const voter = await addVoter(env, "Lu");
    const result = await saveFinalVote({ authUid: voter.authUid, dishId: env.dish1 });
    expect(result).toEqual({ ok: false, reason: "wrong_phase" });
  });
});
