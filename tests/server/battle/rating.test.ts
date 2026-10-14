import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { saveRating } from "../../../lib/server/battle/rating";

interface Env {
  eventId: string;
  familyId: string;
  battleId: string;
}

interface Person {
  participantId: string;
  authUid: string;
  dishId?: string;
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

async function addPerson(env: Env, name: string, role: string, cook = false): Promise<Person> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role${cook ? ", cook_status" : ""})
     values ('${env.eventId}', '${m!.id}', '${role}'${cook ? ", 'active'" : ""}) returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 0)`);
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
  );
  return { participantId: p!.id, authUid };
}

/** Prato confirmado com um cozinheiro em dish_secrets. */
async function addDish(env: Env, cookId: string): Promise<string> {
  const [d] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin) values ('${env.battleId}', 'confirmed') returning id`,
  );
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
  return d!.id;
}

const RATING = { tasty: 4, looks: 4, creative: 3, faithful: 5, ingredientGuess: 2 } as const;

async function balanceOf(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ balance: number }>(
    `select balance from wallets where participant_id = '${participantId}'`,
  );
  return rows[0]!.balance;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("saveRating", () => {
  it("should refuse the admin, writing no rating and no credit", async () => {
    const env = await seedEvent("tasting");
    const admin = await addPerson(env, "Patrick", "admin");
    const cook = await addPerson(env, "Bia", "cook", true);
    const dish = await addDish(env, cook.participantId);
    const result = await saveRating({ authUid: admin.authUid, dishId: dish, ...RATING });
    expect(result).toEqual({ ok: false, reason: "admin_cannot_rate" });
    const rows = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from ratings where voter_id = '${admin.participantId}'`,
    );
    expect(Number(rows[0]!.n)).toBe(0);
    expect(await balanceOf(admin.participantId)).toBe(0);
  });

  it("should store a rating for a dish during tasting", async () => {
    const env = await seedEvent("tasting");
    const guest = await addPerson(env, "Lu", "guest");
    const cook = await addPerson(env, "Bia", "cook", true);
    const dish = await addDish(env, cook.participantId);
    const result = await saveRating({ authUid: guest.authUid, dishId: dish, ...RATING });
    expect(result.ok).toBe(true);
    const rows = await queryTestDb<{ tasty: number; ingredient_guess: number }>(
      `select tasty, ingredient_guess from ratings where voter_id = '${guest.participantId}' and dish_id = '${dish}'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tasty: 4, ingredient_guess: 2 });
  });

  it("should overwrite a previous rating for the same dish (correction)", async () => {
    const env = await seedEvent("tasting");
    const guest = await addPerson(env, "Lu", "guest");
    const cook = await addPerson(env, "Bia", "cook", true);
    const dish = await addDish(env, cook.participantId);
    await saveRating({ authUid: guest.authUid, dishId: dish, ...RATING });
    await saveRating({ authUid: guest.authUid, dishId: dish, ...RATING, tasty: 1 });
    const rows = await queryTestDb<{ tasty: number; n: string }>(
      `select tasty, (select count(*) from ratings where voter_id = '${guest.participantId}' and dish_id = '${dish}')::text as n
       from ratings where voter_id = '${guest.participantId}' and dish_id = '${dish}'`,
    );
    expect(rows[0]!.tasty).toBe(1);
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it("should refuse rating the voter's own dish", async () => {
    const env = await seedEvent("tasting");
    const cook = await addPerson(env, "Bia", "cook", true);
    const ownDish = await addDish(env, cook.participantId);
    const result = await saveRating({ authUid: cook.authUid, dishId: ownDish, ...RATING });
    expect(result).toEqual({ ok: false, reason: "own_dish" });
  });

  it("should refuse outside the tasting phase", async () => {
    const env = await seedEvent("qualif_betting");
    const guest = await addPerson(env, "Lu", "guest");
    const cook = await addPerson(env, "Bia", "cook", true);
    const dish = await addDish(env, cook.participantId);
    const result = await saveRating({ authUid: guest.authUid, dishId: dish, ...RATING });
    expect(result).toEqual({ ok: false, reason: "wrong_phase" });
  });

  it("should credit +20 once when the questionnaire is complete", async () => {
    const env = await seedEvent("tasting");
    const guest = await addPerson(env, "Lu", "guest");
    const cookA = await addPerson(env, "A", "cook", true);
    const cookB = await addPerson(env, "B", "cook", true);
    const dishA = await addDish(env, cookA.participantId);
    const dishB = await addDish(env, cookB.participantId);
    // guest não é cozinheiro: precisa avaliar os dois pratos pra completar.
    await saveRating({ authUid: guest.authUid, dishId: dishA, ...RATING });
    expect(await balanceOf(guest.participantId)).toBe(0); // incompleto ainda
    await saveRating({ authUid: guest.authUid, dishId: dishB, ...RATING });
    expect(await balanceOf(guest.participantId)).toBe(20); // completou
    // Corrigir uma nota depois de completo não credita de novo.
    await saveRating({ authUid: guest.authUid, dishId: dishA, ...RATING, tasty: 2 });
    expect(await balanceOf(guest.participantId)).toBe(20);
  });

  it("should not require a cook to rate their own dish to complete", async () => {
    const env = await seedEvent("tasting");
    const cookA = await addPerson(env, "A", "cook", true);
    const cookB = await addPerson(env, "B", "cook", true);
    await addDish(env, cookA.participantId); // prato do cookA (não precisa avaliar o próprio)
    const dishB = await addDish(env, cookB.participantId);
    // cookA avalia só o prato que não é dele (dishB) → completo.
    await saveRating({ authUid: cookA.authUid, dishId: dishB, ...RATING });
    expect(await balanceOf(cookA.participantId)).toBe(20);
  });
});
