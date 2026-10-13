import { describe, expect, it } from "vitest";

import { anonClient, authedClient, listPublicTables } from "./helpers";

/**
 * O cliente do navegador nunca escreve no banco direto. Garante que nem
 * `anon` nem `authenticated` conseguem INSERT em nenhuma tabela.
 */
describe("database writes", () => {
  it("should reject inserts from anon and authenticated on every table", async () => {
    const tables = await listPublicTables();
    expect(tables.length).toBeGreaterThan(0);

    const clients = [anonClient(), await authedClient()];

    for (const table of tables) {
      for (const client of clients) {
        const { error } = await client.from(table).insert({}).select();
        expect(error, `insert should fail on ${table}`).toBeTruthy();
      }
    }
  });
});
