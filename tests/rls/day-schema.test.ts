import { afterAll, describe, expect, it } from "vitest";

import { queryTestDb, testSql } from "../db/helpers";

/**
 * Colunas de semente do dia do evento, pra reproduzir sorteios no servidor:
 * `games.tasting_seed` (numeração + opções do palpite) e, mais pra frente,
 * `bet_windows.boost_seed` (turbinadas).
 */

afterAll(async () => {
  await testSql.end();
});

async function columnType(table: string, column: string): Promise<string | null> {
  const rows = await queryTestDb<{ data_type: string }>(
    `select data_type from information_schema.columns
     where table_schema = 'public' and table_name = '${table}' and column_name = '${column}'`,
  );
  return rows[0]?.data_type ?? null;
}

describe("games schema", () => {
  it("should carry a bigint tasting_seed column for reproducible numbering", async () => {
    expect(await columnType("games", "tasting_seed")).toBe("bigint");
  });
});

describe("bet_windows schema", () => {
  it("should carry a bigint boost_seed column for reproducible boosts", async () => {
    expect(await columnType("bet_windows", "boost_seed")).toBe("bigint");
  });
});
