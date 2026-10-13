import { afterAll, describe, expect, it } from "vitest";

import { queryTestDb, testSql } from "../db/helpers";

afterAll(async () => {
  await testSql.end();
});

describe("security definer functions", () => {
  it("should all pin a fixed search_path", async () => {
    const rows = await queryTestDb<{ proname: string; proconfig: string[] | null }>(
      `select proname, proconfig
       from pg_proc
       where prosecdef and pronamespace = 'public'::regnamespace`,
    );

    expect(rows.length).toBeGreaterThan(0);
    for (const fn of rows) {
      const config = (fn.proconfig ?? []).join(",");
      expect(config, `${fn.proname} must set search_path`).toMatch(/search_path=/);
    }
  });
});
