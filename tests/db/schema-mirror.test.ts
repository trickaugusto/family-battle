import { getTableName, isTable } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import * as schema from "../../lib/db/schema";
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
});
