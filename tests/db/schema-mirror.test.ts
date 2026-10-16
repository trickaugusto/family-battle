import { getTableColumns, getTableName, isTable } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import * as schema from "../../lib/db/schema";
import { auctionItems } from "../../lib/db/schema";
import { listPublicTables, testSql } from "./helpers";

afterAll(async () => {
  await testSql.end();
});

describe("Drizzle schema", () => {
  it("should mirror every database table", async () => {
    const dbTables = new Set(await listPublicTables());

    const drizzleTables = new Set(
      Object.values(schema)
        .filter((value) => isTable(value))
        .map((table) => getTableName(table)),
    );

    for (const name of dbTables) {
      expect(drizzleTables, `database table without a Drizzle mirror: ${name}`).toContain(name);
    }
  });

  it("should mirror every auction_items column", async () => {
    const rows = await testSql<{ column_name: string }[]>`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'auction_items'`;
    const dbColumns = new Set(rows.map((r) => r.column_name));
    const drizzleColumns = new Set(Object.values(getTableColumns(auctionItems)).map((c) => c.name));
    expect(drizzleColumns).toEqual(dbColumns);
  });
});
