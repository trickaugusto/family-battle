import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { withTx } from "../../../lib/server/db";
import { advancePhase } from "../../../lib/server/phase/advance";
import { applyClose } from "../../../lib/server/phase/effects/close";
import { createRng, pick } from "../../../lib/game/rng";
import { compareIds } from "../../../lib/game/stats";
import { addPerson, NOW, seedAuctionEvent, type AuctionEnv } from "../auction/fixtures";
import { addDish, awardRows, bet, rate, settledMarket } from "./fixtures";

/**
 * Troféus calculados uma vez, no efeito de `closed` (Task 7): vencedor e
 * semente vêm do servidor; patrocinador e prêmio são do organizador e
 * sobrevivem ao cálculo.
 */

beforeEach(resetDb);
afterAll(async () => {
  await testSql.end();
});

const close = (env: AuctionEnv) => withTx((tx) => applyClose(tx, env.eventId));

/**
 * Lu acerta os 2 ingredientes, Zé lucra 40 nas apostas. O admin acerta e lucra
 * mais que todo mundo, de propósito: ele não pode levar nada.
 */
async function battle(env: AuctionEnv) {
  const ana = await addPerson(env, "Ana", "cook");
  const bia = await addPerson(env, "Bia", "cook");
  const lu = await addPerson(env, "Lu", "guest");
  const ze = await addPerson(env, "Ze", "guest");
  const a = await addDish(env, ana.id, 1);
  const b = await addDish(env, bia.id, 2);
  await rate(env, lu.id, a, 4, true);
  await rate(env, lu.id, b, 4, true);
  await rate(env, ze.id, a, 5, true);
  await rate(env, ze.id, b, 3, false);
  await rate(env, ana.id, b, 4, false);
  await rate(env, bia.id, a, 4, false);
  await rate(env, env.adminId, a, 4, true);
  await rate(env, env.adminId, b, 4, true);
  const m = await settledMarket(env, a);
  await bet(m, ze.id, 10, 50);
  await bet(m, lu.id, 10, 0);
  await bet(m, env.adminId, 100, 900);
  return { ana, bia, lu, ze };
}

describe("trophies when closing", () => {
  it("should store a winner for each of the three trophies when closing", async () => {
    const env = await seedAuctionEvent("auction");
    const { lu, ze } = await battle(env);
    const res = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "closed", confirm: true, nowMs: NOW });
    expect(res).toEqual({ ok: true, phase: "closed" });
    const rows = await awardRows(env);
    expect(rows.get("best_palate")?.winner_id).toBe(lu.id);
    expect(rows.get("best_bettor")?.winner_id).toBe(ze.id);
    expect(rows.get("fair_judge")?.winner_id).not.toBeNull();
  });

  it("should never award the admin", async () => {
    const env = await seedAuctionEvent("auction");
    await battle(env);
    await close(env);
    const winners = [...(await awardRows(env)).values()].map((r) => r.winner_id);
    expect(winners).toHaveLength(3);
    expect(winners).not.toContain(env.adminId);
  });

  it("should keep the sponsor and prize configured by the admin", async () => {
    const env = await seedAuctionEvent("auction");
    const { lu } = await battle(env);
    const [sp] = await queryTestDb<{ id: string }>(
      `insert into sponsors (event_id, name, tier, paid) values ('${env.eventId}', 'Padaria', 'gold', true) returning id`,
    );
    await queryTestDb(
      `insert into awards (game_id, kind, sponsor_id, prize_text) values ('${env.battleId}', 'best_palate', '${sp!.id}', 'Cesta')`,
    );
    await close(env);
    const row = (await awardRows(env)).get("best_palate");
    expect(row?.sponsor_id).toBe(sp!.id);
    expect(row?.prize_text).toBe("Cesta");
    expect(row?.winner_id).toBe(lu.id);
  });

  it("should not recompute winners when closed runs twice", async () => {
    const env = await seedAuctionEvent("auction");
    await battle(env);
    await close(env);
    const first = await awardRows(env);
    await queryTestDb(`update awards set winner_id = null where game_id = '${env.battleId}'`);
    await close(env);
    const second = await awardRows(env);
    expect([...second.values()].every((r) => r.winner_id === null)).toBe(true);
    expect(second.get("best_palate")?.tiebreak_seed).toBe(first.get("best_palate")?.tiebreak_seed);
  });

  it("should leave the winner null when nobody is eligible", async () => {
    const env = await seedAuctionEvent("auction");
    await close(env);
    const rows = await awardRows(env);
    expect(rows.size).toBe(3);
    expect([...rows.values()].every((r) => r.winner_id === null)).toBe(true);
  });

  it("should break a tie deterministically from the stored seed", async () => {
    const env = await seedAuctionEvent("auction");
    const ana = await addPerson(env, "Ana", "cook");
    const lu = await addPerson(env, "Lu", "guest");
    const ze = await addPerson(env, "Ze", "guest");
    const a = await addDish(env, ana.id, 1);
    await rate(env, lu.id, a, 4, true);
    await rate(env, ze.id, a, 4, true);
    await close(env);
    const row = (await awardRows(env)).get("best_palate");
    const seed = Number(row!.tiebreak_seed);
    // Paladar de ouro é o primeiro a consumir a semente (computeAwards).
    const expected = pick([lu.id, ze.id].sort(compareIds), createRng(seed));
    expect(row!.winner_id).toBe(expected);
  });
});
