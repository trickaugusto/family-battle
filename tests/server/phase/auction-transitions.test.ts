import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { advancePhase } from "../../../lib/server/phase/advance";
import { createParticipant } from "../../../lib/server/participants/create";
import { createRng, shuffle } from "../../../lib/game/rng";
import { addItems, addPerson, addSoldItem, balanceOf, items, NOW, seedAuctionEvent } from "../auction/fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

async function auctionSeed(gameId: string): Promise<number | null> {
  const rows = await queryTestDb<{ auction_seed: string | null }>(
    `select auction_seed::text from games where id = '${gameId}'`,
  );
  const s = rows[0]?.auction_seed ?? null;
  return s === null ? null : Number(s);
}

describe("grand_reveal → auction", () => {
  it("should credit 100 coins to everyone including the admin when the auction starts", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    const lu = await addPerson(env, "Lu", "guest", 120);
    await addItems(env, 3);

    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "auction", confirm: false, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "auction" });
    expect(await balanceOf(env.adminId)).toBe(100);
    expect(await balanceOf(lu.id)).toBe(220);
  });

  it("should refuse to start the auction without gifts", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "auction", confirm: true, nowMs: NOW });
    expect(result).toEqual({
      ok: false,
      reason: "blocked",
      kind: "blocking",
      messages: ["Cadastre pelo menos 1 presente do leilão."],
    });
  });

  it("should shuffle the queue with a stored seed", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    await addItems(env, 12);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "auction", confirm: false, nowMs: NOW });

    const seed = await auctionSeed(env.auctionId);
    expect(seed).not.toBeNull();
    const numbers = Array.from({ length: 12 }, (_, i) => i + 1);
    const expectedOrder = shuffle(numbers, createRng(seed!));
    const byQueue = (await items(env)).sort((a, b) => a.queue_pos - b.queue_pos);
    expect(byQueue.map((r) => r.number)).toEqual(expectedOrder);
    expect(byQueue.map((r) => r.queue_pos)).toEqual(numbers);
  });

  it("should not pay the auction bonus twice", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    await addItems(env, 1);
    await advancePhase({ adminAuthUid: env.adminAuthUid, to: "auction", confirm: false, nowMs: NOW });
    const again = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "auction", confirm: false, nowMs: NOW });
    expect(again).toEqual({ ok: false, reason: "invalid_transition" });
    const rows = await queryTestDb<{ n: number }>(
      `select count(*)::int as n from coin_ledger where participant_id = '${env.adminId}' and reason = 'auction_bonus'`,
    );
    expect(rows[0]!.n).toBe(1);
  });

  it("should give a late joiner in auction the start and auction bonuses", async () => {
    const env = await seedAuctionEvent("auction");
    const [ev] = await queryTestDb<{ code: string }>(`select code from events where id = '${env.eventId}'`);
    const result = await createParticipant({
      authUid: randomUUID(),
      eventCode: ev!.code,
      name: "Tio Zé",
      choice: "guest",
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await balanceOf(result.participantId)).toBe(200);
  });
});

describe("auction → closed", () => {
  it("should mark queued gifts as unsold and delist the showcase when closing", async () => {
    const env = await seedAuctionEvent("auction");
    const lu = await addPerson(env, "Lu", "guest", 100);
    await addItems(env, 2);
    const sold = await addSoldItem(env, 3, lu.id, { name: "Caneca", listedPrice: 80 });

    const warn = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "closed", confirm: false, nowMs: NOW });
    expect(warn).toEqual({
      ok: false,
      reason: "blocked",
      kind: "needs_confirm",
      messages: ["2 presentes ainda na fila. Encerrar mesmo assim?"],
    });

    const result = await advancePhase({ adminAuthUid: env.adminAuthUid, to: "closed", confirm: true, nowMs: NOW });
    expect(result).toEqual({ ok: true, phase: "closed" });
    const rows = await items(env);
    expect(rows.filter((r) => r.status === "unsold").map((r) => r.number)).toEqual([1, 2]);
    const caneca = rows.find((r) => r.id === sold)!;
    expect(caneca).toMatchObject({ status: "sold", owner_id: lu.id, listed_price: null });
  });
});
