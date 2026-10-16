import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { queryTestDb, resetDb, testSql } from "../../db/helpers";
import { passCurrentItem } from "../../../lib/server/auction/pass";
import { addItems, items, NOW, seedAuctionEvent, type AuctionEnv } from "./fixtures";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

/** "Sem lance" com a contagem de passes que o leiloeiro viu (lida do banco se omitida). */
async function pass(
  env: AuctionEnv,
  itemId: string,
  key = randomUUID(),
  expectedPassCount?: number,
  nowMs = NOW,
) {
  const seen =
    expectedPassCount ??
    (await queryTestDb<{ pass_count: number }>(`select pass_count from auction_items where id = '${itemId}'`))[0]!
      .pass_count;
  return passCurrentItem({
    adminAuthUid: env.adminAuthUid,
    itemId,
    idempotencyKey: key,
    expectedPassCount: seen,
    nowMs,
  });
}

/** `passed_at` do presente em ms (null se nunca passou). */
async function passedAtMs(itemId: string): Promise<number | null> {
  const rows = await queryTestDb<{ ms: string | null }>(
    `select (extract(epoch from passed_at) * 1000)::bigint::text as ms from auction_items where id = '${itemId}'`,
  );
  return rows[0]!.ms === null ? null : Number(rows[0]!.ms);
}

/** Números na ordem da fila, só dos que ainda estão na fila. */
async function queueOrder(env: AuctionEnv): Promise<number[]> {
  return (await items(env))
    .filter((r) => r.status === "queued")
    .sort((a, b) => a.queue_pos - b.queue_pos)
    .map((r) => r.number);
}

describe("passCurrentItem", () => {
  it("should move a gift with no bid to the end of the queue", async () => {
    const env = await seedAuctionEvent("auction");
    const [first] = await addItems(env, 3);
    expect(await pass(env, first!)).toEqual({ ok: true, status: "queued" });
    expect(await queueOrder(env)).toEqual([2, 3, 1]);
    expect((await items(env))[0]!.pass_count).toBe(1);
  });

  it("should remove a gift on its second pass", async () => {
    const env = await seedAuctionEvent("auction");
    const [first] = await addItems(env, 1);
    expect(await pass(env, first!)).toEqual({ ok: true, status: "queued" });
    expect(await pass(env, first!)).toEqual({ ok: true, status: "removed" });
    expect((await items(env))[0]).toMatchObject({ status: "removed", pass_count: 2 });
    expect(await queueOrder(env)).toEqual([]);
  });

  it("should stamp passed_at with the action clock on every pass", async () => {
    const env = await seedAuctionEvent("auction");
    const [only] = await addItems(env, 1);
    await pass(env, only!, randomUUID(), 0, NOW);
    expect(await passedAtMs(only!)).toBe(NOW);
    expect(await pass(env, only!, randomUUID(), 1, NOW + 5_000)).toEqual({ ok: true, status: "removed" });
    expect(await passedAtMs(only!)).toBe(NOW + 5_000);
  });

  it("should advance the current gift to the next in queue", async () => {
    const env = await seedAuctionEvent("auction");
    const [first, second] = await addItems(env, 2);
    await pass(env, first!);
    // O atual agora é o nº 2: passar o nº 1 de novo é item velho.
    expect(await pass(env, first!)).toEqual({ ok: false, reason: "not_current" });
    expect(await pass(env, second!)).toEqual({ ok: true, status: "queued" });
  });

  it("should replay a double tap without passing twice", async () => {
    const env = await seedAuctionEvent("auction");
    const [first] = await addItems(env, 2);
    const key = randomUUID();
    const [a, b] = await Promise.all([pass(env, first!, key), pass(env, first!, key)]);
    expect(a).toEqual({ ok: true, status: "queued" });
    expect(b).toEqual(a);
    expect((await items(env))[0]!.pass_count).toBe(1);
  });

  it("should not remove the last gift when a pass is retried with a new key", async () => {
    const env = await seedAuctionEvent("auction");
    const [only] = await addItems(env, 1);
    expect(await pass(env, only!, randomUUID(), 0)).toEqual({ ok: true, status: "queued" });
    // Retentativa (resposta perdida) com chave nova: o leiloeiro ainda viu 0 passes.
    expect(await pass(env, only!, randomUUID(), 0)).toEqual({ ok: false, reason: "not_current" });
    expect((await items(env))[0]).toMatchObject({ status: "queued", pass_count: 1 });
  });

  it("should refuse a stale item id", async () => {
    const env = await seedAuctionEvent("auction");
    const [, second] = await addItems(env, 2);
    expect(await pass(env, second!)).toEqual({ ok: false, reason: "not_current" });
    expect(await queueOrder(env)).toEqual([1, 2]);
  });

  it("should refuse outside the auction phase", async () => {
    const env = await seedAuctionEvent("grand_reveal");
    const [first] = await addItems(env, 1);
    expect(await pass(env, first!)).toEqual({ ok: false, reason: "wrong_phase" });
  });
});
