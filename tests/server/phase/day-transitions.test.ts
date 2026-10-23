import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { advancePhase } from "../../../lib/server/phase/advance";
import { drawNumbering } from "../../../lib/server/phase/numbering";
import { closeWindowNow } from "../../../lib/server/phase/close-window";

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
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${admin!.id}', '${ev!.id}', 0)`);
  const adminAuthUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${adminAuthUid}', '${ev!.id}', '${admin!.id}', 'participant')`,
  );
  return { adminAuthUid, eventId: ev!.id, familyId: fam!.id, battleId: battle!.id };
}

/** Participante com carteira; cozinheiros ganham um prato (dish + dish_secret). */
async function addParticipant(
  env: Env,
  name: string,
  role: string,
  opts: { checkin?: "confirmed" | "pending" | "absent" } = {},
): Promise<{ participantId: string; dishId?: string }> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role${role === "cook" ? ", cook_status" : ""})
     values ('${env.eventId}', '${m!.id}', '${role}'${role === "cook" ? ", 'active'" : ""}) returning id`,
  );
  await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', 0)`);
  if (role === "cook") {
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin) values ('${env.battleId}', '${opts.checkin ?? "pending"}') returning id`,
    );
    const [dessert] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${env.battleId}', 'Doce ${name}', 'drawn') returning id`,
    );
    const [ing] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${env.battleId}', 'Ing ${name}', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
       values ('${dish!.id}', '${p!.id}', '${dessert!.id}', '${ing!.id}')`,
    );
    return { participantId: p!.id, dishId: dish!.id };
  }
  return { participantId: p!.id };
}

/** Ingredientes extras no pool (B7: as opções erradas saem de todos os cadastrados). */
async function addPoolIngredients(env: Env, names: readonly string[]): Promise<void> {
  for (const name of names) {
    await queryTestDb(`insert into ingredients (game_id, name) values ('${env.battleId}', '${name}')`);
  }
}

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

describe("advancePhase to checkin", () => {
  it("should credit +100 to everyone and +50 to the admin", async () => {
    const env = await seedEvent("draw_closed");
    const guest = await addParticipant(env, "Lu", "guest");
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "checkin", confirm: true, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "checkin" });
    expect(await balanceOf(guest.participantId)).toBe(100);
    const adminRows = await queryTestDb<{ id: string }>(
      `select id from participants where event_id = '${env.eventId}' and role = 'admin'`,
    );
    expect(await balanceOf(adminRows[0]!.id)).toBe(150);
  });
});

/** Três pratos confirmados (e ingredientes no pool) — o mínimo pra numerar. */
async function threeConfirmed(env: Env) {
  const a = await addParticipant(env, "A", "cook", { checkin: "confirmed" });
  await addParticipant(env, "B", "cook", { checkin: "confirmed" });
  await addParticipant(env, "C", "cook", { checkin: "confirmed" });
  await addPoolIngredients(env, ["Canela", "Mel", "Noz"]);
  return a;
}

const draw = (env: Env, confirm = true) => drawNumbering({ adminAuthUid: env.adminAuthUid, confirm, nowMs: NOW });

describe("drawNumbering", () => {
  it("should mark unconfirmed dishes absent and their cooks withdrawn", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    const absent = await addParticipant(env, "D", "cook", { checkin: "pending" });
    expect(await draw(env)).toEqual({ ok: true });
    const dishRow = await queryTestDb<{ checkin: string }>(`select checkin from dishes where id = '${absent.dishId}'`);
    expect(dishRow[0]!.checkin).toBe("absent");
    const cookRow = await queryTestDb<{ cook_status: string | null }>(
      `select cook_status from participants where id = '${absent.participantId}'`,
    );
    expect(cookRow[0]!.cook_status).toBe("withdrawn");
  });

  it("should assign a distinct tasting number to each confirmed dish", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    await draw(env);
    const nums = await queryTestDb<{ tasting_number: number }>(
      `select tasting_number from dishes where game_id = '${env.battleId}' and checkin = 'confirmed' order by tasting_number`,
    );
    expect(nums.map((r) => r.tasting_number)).toEqual([1, 2, 3]);
  });

  it("should copy the drawn dessert name and generate four guess options per confirmed dish", async () => {
    const env = await seedEvent("checkin");
    const a = await threeConfirmed(env);
    await draw(env);
    const nameRow = await queryTestDb<{ dessert_name: string }>(`select dessert_name from dishes where id = '${a.dishId}'`);
    expect(nameRow[0]!.dessert_name).toBe("Doce A");
    const opts = await queryTestDb<{ n: string }>(`select count(*)::text as n from dish_guess_options where dish_id = '${a.dishId}'`);
    expect(Number(opts[0]!.n)).toBe(4);
  });

  it("should keep the event in check-in and pay nothing yet", async () => {
    const env = await seedEvent("checkin");
    const a = await threeConfirmed(env);
    await draw(env);
    const ev = await queryTestDb<{ phase: string }>(`select phase from events where id = '${env.eventId}'`);
    expect(ev[0]!.phase).toBe("checkin");
    expect(await balanceOf(a.participantId)).toBe(0);
  });

  it("should refuse to draw the numbering twice", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    await draw(env);
    expect(await draw(env)).toEqual({ ok: false, reason: "blocked", kind: "blocking", messages: ["A numeração já foi sorteada"] });
  });

  it("should block with fewer than three confirmed dishes", async () => {
    const env = await seedEvent("checkin");
    await addParticipant(env, "A", "cook", { checkin: "confirmed" });
    expect(await draw(env)).toMatchObject({ ok: false, reason: "blocked", kind: "blocking" });
  });

  it("should ask to confirm when some dishes did not arrive", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    await addParticipant(env, "D", "cook", { checkin: "pending" });
    expect(await draw(env, false)).toEqual({
      ok: false,
      reason: "blocked",
      kind: "needs_confirm",
      messages: ["1 prato sem check-in vai sair da batalha"],
    });
  });

  it("should refuse a non-admin device", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    expect(await drawNumbering({ adminAuthUid: randomUUID(), confirm: true, nowMs: NOW })).toEqual({ ok: false, reason: "forbidden" });
  });
});

describe("advancePhase to tasting", () => {
  it("should refuse to start the tasting before the numbering", async () => {
    const env = await seedEvent("checkin");
    await threeConfirmed(env);
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "tasting", confirm: true, nowMs: NOW });
    expect(result).toEqual({
      ok: false,
      reason: "blocked",
      kind: "blocking",
      messages: ["Sorteie a numeração antes de começar a degustação"],
    });
  });

  it("should open the tasting and credit +50 to each confirmed cook once numbered", async () => {
    const env = await seedEvent("checkin");
    const a = await threeConfirmed(env);
    await draw(env);
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "tasting", confirm: false, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "tasting" });
    expect(await balanceOf(a.participantId)).toBe(50);
  });
});

describe("advancePhase to final_voting", () => {
  it("should move to final_voting without crediting coins", async () => {
    const env = await seedEvent("qualif_revealed");
    const guest = await addParticipant(env, "Lu", "guest");
    const result = await advancePhase({
      adminAuthUid: env.adminAuthUid,
      to: "final_voting",
      confirm: true,
      nowMs: NOW,
    });
    expect(result).toEqual({ ok: true, phase: "final_voting" });
    expect(await balanceOf(guest.participantId)).toBe(0);
  });
});

describe("closeWindowNow", () => {
  it("should set the current phase window closes_at to now", async () => {
    const env = await seedEvent("qualif_betting");
    await queryTestDb(
      `insert into bet_windows (game_id, stage, opens_at, closes_at)
       values ('${env.battleId}', 'qualif', to_timestamp(${NOW} / 1000.0), to_timestamp(${NOW + 600_000} / 1000.0))`,
    );
    const result = await closeWindowNow({ adminAuthUid: env.adminAuthUid, nowMs: NOW });
    expect(result.ok).toBe(true);
    const rows = await queryTestDb<{ closes_ms: string }>(
      `select (extract(epoch from closes_at) * 1000)::bigint as closes_ms from bet_windows where game_id = '${env.battleId}' and stage = 'qualif'`,
    );
    expect(Number(rows[0]!.closes_ms)).toBe(NOW);
  });

  it("should refuse a non-admin device", async () => {
    await seedEvent("qualif_betting");
    const result = await closeWindowNow({ adminAuthUid: randomUUID(), nowMs: NOW });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });
});
