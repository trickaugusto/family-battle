import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { withTx } from "../../../lib/server/db";
import { loadSnapshot } from "../../../lib/server/phase/snapshot";

const NOW = 1_700_000_000_000;

interface Env {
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
  return { eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

async function addParticipant(env: Env, name: string, role: string): Promise<string> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role${role === "cook" ? ", cook_status" : ""})
     values ('${env.eventId}', '${m!.id}', '${role}'${role === "cook" ? ", 'active'" : ""}) returning id`,
  );
  return p!.id;
}

/** Prato confirmado/pendente/ausente, opcionalmente com um cozinheiro em dish_secrets. */
async function addDish(env: Env, checkin: string, cookId?: string): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin) values ('${env.battleId}', '${checkin}') returning id`,
  );
  if (cookId) {
    const [dessert] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${env.battleId}', 'D-${d!.id}', 'drawn') returning id`,
    );
    const [ing] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'I-${d!.id}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
       values ('${d!.id}', '${cookId}', '${dessert!.id}', '${ing!.id}')`,
    );
  }
  return d!.id;
}

async function addRating(env: Env, voterId: string, dishId: string): Promise<void> {
  await queryTestDb(
    `insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
     values ('${env.battleId}', '${voterId}', '${dishId}', 4, 4, 4, 4, 1)`,
  );
}

async function snapshotOf(env: Env) {
  return withTx((tx) => loadSnapshot(tx, env.eventId, NOW));
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("loadSnapshot dishes", () => {
  it("should count confirmed and unconfirmed dishes", async () => {
    const env = await seedEvent("checkin");
    await addDish(env, "confirmed");
    await addDish(env, "confirmed");
    await addDish(env, "pending");
    const s = await snapshotOf(env);
    expect(s.confirmedDishes).toBe(2);
    expect(s.unconfirmedDishes).toBe(1);
  });

  it("should not count absent dishes as unconfirmed", async () => {
    const env = await seedEvent("checkin");
    await addDish(env, "confirmed");
    await addDish(env, "absent");
    const s = await snapshotOf(env);
    expect(s.confirmedDishes).toBe(1);
    expect(s.unconfirmedDishes).toBe(0);
  });
});

describe("loadSnapshot qualif voters", () => {
  it("should expect every non-admin participant", async () => {
    const env = await seedEvent("tasting");
    await addParticipant(env, "Admin", "admin");
    await addParticipant(env, "Guest1", "guest");
    await addParticipant(env, "Cook1", "cook");
    const s = await snapshotOf(env);
    expect(s.qualifVoters.expected).toBe(2);
  });

  it("should count a voter as complete only after rating every dish but their own", async () => {
    const env = await seedEvent("tasting");
    const cookA = await addParticipant(env, "CookA", "cook");
    const guest = await addParticipant(env, "Guest", "guest");
    const dishA = await addDish(env, "confirmed", cookA); // prato do CookA
    const dishB = await addDish(env, "confirmed"); // outro prato
    // CookA avalia só o prato que não é o dele (dishB) → completo.
    await addRating(env, cookA, dishB);
    // Guest avalia só um dos dois → incompleto.
    await addRating(env, guest, dishA);
    const s = await snapshotOf(env);
    expect(s.qualifVoters.completed).toBe(1);
  });
});

describe("loadSnapshot final voters", () => {
  it("should exclude the two finalist cooks from the expected count", async () => {
    const env = await seedEvent("final_voting");
    await addParticipant(env, "Admin", "admin");
    const cook1 = await addParticipant(env, "Cook1", "cook");
    const cook2 = await addParticipant(env, "Cook2", "cook");
    await addParticipant(env, "Guest", "guest");
    // Dois pratos finalistas (rank 1 e 2) com esses cozinheiros.
    const d1 = await addDish(env, "confirmed", cook1);
    const d2 = await addDish(env, "confirmed", cook2);
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${d1}', 'qualif', 1)`,
    );
    await queryTestDb(
      `insert into results (game_id, dish_id, stage, rank) values ('${env.battleId}', '${d2}', 'qualif', 2)`,
    );
    const s = await snapshotOf(env);
    // Não-admin = cook1, cook2, guest (3); menos os 2 finalistas = 1.
    expect(s.finalVoters.expected).toBe(1);
  });

  it("should count distinct final voters", async () => {
    const env = await seedEvent("final_voting");
    const cook1 = await addParticipant(env, "Cook1", "cook");
    const guest = await addParticipant(env, "Guest", "guest");
    const d1 = await addDish(env, "confirmed", cook1);
    await queryTestDb(
      `insert into final_votes (game_id, voter_id, dish_id) values ('${env.battleId}', '${guest}', '${d1}')`,
    );
    const s = await snapshotOf(env);
    expect(s.finalVoters.voted).toBe(1);
  });
});

describe("loadSnapshot bet window", () => {
  it("should read the closes_at of the qualif window during qualif_betting", async () => {
    const env = await seedEvent("qualif_betting");
    const closesAt = new Date(NOW + 600_000).toISOString();
    await queryTestDb(
      `insert into bet_windows (game_id, stage, opens_at, closes_at)
       values ('${env.battleId}', 'qualif', to_timestamp(${NOW} / 1000.0), '${closesAt}')`,
    );
    const s = await snapshotOf(env);
    expect(s.betWindowClosesAtMs).toBe(NOW + 600_000);
  });

  it("should read the final window during grand_reveal", async () => {
    const env = await seedEvent("grand_reveal");
    const closesAt = new Date(NOW + 300_000).toISOString();
    await queryTestDb(
      `insert into bet_windows (game_id, stage, opens_at, closes_at)
       values ('${env.battleId}', 'final', to_timestamp(${NOW} / 1000.0), '${closesAt}')`,
    );
    const s = await snapshotOf(env);
    expect(s.betWindowClosesAtMs).toBe(NOW + 300_000);
  });

  it("should be null when no window exists for the phase", async () => {
    const env = await seedEvent("tasting");
    const s = await snapshotOf(env);
    expect(s.betWindowClosesAtMs).toBeNull();
  });
});
