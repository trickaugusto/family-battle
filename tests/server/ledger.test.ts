import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { withTx } from "../../lib/server/db";
import { applyCoins } from "../../lib/server/ledger";

async function newWallet(initial: number): Promise<string> {
  const fam = await queryTestDb<{ id: string }>(
    "insert into families(name) values ('F') returning id",
  );
  const ev = await queryTestDb<{ id: string }>(
    `insert into events(family_id, name, code) values ('${fam[0]!.id}', 'ev', '${newCode()}') returning id`,
  );
  const mem = await queryTestDb<{ id: string }>(
    `insert into members(family_id, name) values ('${fam[0]!.id}', 'P') returning id`,
  );
  const part = await queryTestDb<{ id: string }>(
    `insert into participants(event_id, member_id, role) values ('${ev[0]!.id}', '${mem[0]!.id}', 'guest') returning id`,
  );
  // Começa com carteira zerada; o saldo inicial entra por applyCoins para
  // manter a invariante balance = soma do ledger.
  await queryTestDb(
    `insert into wallets(participant_id, event_id, balance) values ('${part[0]!.id}', '${ev[0]!.id}', 0)`,
  );
  if (initial > 0) {
    await withTx((tx) =>
      applyCoins(tx, { participantId: part[0]!.id, amount: initial, reason: "start" }),
    );
  }
  return part[0]!.id;
}

async function ledgerSum(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ sum: string | null }>(
    `select coalesce(sum(amount), 0) as sum from coin_ledger where participant_id = '${participantId}'`,
  );
  return Number(rows[0]!.sum);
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

describe("applyCoins", () => {
  it("should credit then debit keeping balance equal to the ledger sum", async () => {
    const id = await newWallet(0);
    await withTx((tx) => applyCoins(tx, { participantId: id, amount: 100, reason: "start" }));
    await withTx((tx) => applyCoins(tx, { participantId: id, amount: -30, reason: "auction_buy" }));

    expect(await balanceOf(id)).toBe(70);
    expect(await ledgerSum(id)).toBe(70);
  });

  it("should reject a debit that would make the balance negative and write no ledger row", async () => {
    const id = await newWallet(10);
    await expect(
      withTx((tx) => applyCoins(tx, { participantId: id, amount: -20, reason: "auction_buy" })),
    ).rejects.toThrow();

    expect(await balanceOf(id)).toBe(10);
    expect(await ledgerSum(id)).toBe(10);
  });

  it("should keep 20 concurrent debits consistent without going negative", async () => {
    const id = await newWallet(100);
    const ops = Array.from({ length: 20 }, () =>
      withTx((tx) => applyCoins(tx, { participantId: id, amount: -5, reason: "auction_buy" })),
    );
    const settled = await Promise.allSettled(ops);
    const ok = settled.filter((s) => s.status === "fulfilled").length;

    expect(ok).toBe(20);
    expect(await balanceOf(id)).toBe(0);
    expect(await ledgerSum(id)).toBe(0);
  });
});
