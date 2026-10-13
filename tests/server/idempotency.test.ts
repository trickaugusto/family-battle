import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { newCode, queryTestDb, resetDb, testSql } from "../db/helpers";
import { withTx } from "../../lib/server/db";
import { applyCoins } from "../../lib/server/ledger";
import { withIdempotency } from "../../lib/server/idempotency";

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
  await queryTestDb(
    `insert into wallets(participant_id, event_id, balance) values ('${part[0]!.id}', '${ev[0]!.id}', ${initial})`,
  );
  return part[0]!.id;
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

describe("withIdempotency", () => {
  it("should apply the effect only once for the same key", async () => {
    const id = await newWallet(0);
    const key = "credit-start-1";

    const run = () =>
      withTx((tx) =>
        withIdempotency(tx, key, id, async () => {
          const { balance } = await applyCoins(tx, {
            participantId: id,
            amount: 100,
            reason: "start",
          });
          return { balance };
        }),
      );

    const first = await run();
    const second = await run();

    expect(first).toEqual({ balance: 100 });
    expect(second).toEqual({ balance: 100 });
    expect(await balanceOf(id)).toBe(100);
  });

  it("should apply the effect once under concurrent calls with the same key", async () => {
    const id = await newWallet(0);
    const key = "credit-start-concurrent";

    const run = () =>
      withTx((tx) =>
        withIdempotency(tx, key, id, async () => {
          const { balance } = await applyCoins(tx, {
            participantId: id,
            amount: 100,
            reason: "start",
          });
          return { balance };
        }),
      );

    await Promise.allSettled([run(), run(), run()]);

    // Qualquer que seja a ordem, o crédito entra uma única vez.
    expect(await balanceOf(id)).toBe(100);
  });
});
