import { describe, expect, it } from "vitest";

import { anonClient, authedClient, listPublicTables } from "./helpers";

/**
 * O cliente do navegador nunca escreve no banco direto. Garante que nem
 * `anon` nem `authenticated` conseguem INSERT, UPDATE ou DELETE em nenhuma
 * tabela (o grant de escrita é revogado na migration 0004).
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

  it("should reject updates from anon and authenticated on every table", async () => {
    const tables = await listPublicTables();
    const clients = [anonClient(), await authedClient()];

    for (const table of tables) {
      for (const client of clients) {
        const { error } = await client.from(table).update({ x: 1 }).neq("x", "x");
        expect(error, `update should fail on ${table}`).toBeTruthy();
      }
    }
  });

  it("should reject deletes from anon and authenticated on every table", async () => {
    const tables = await listPublicTables();
    const clients = [anonClient(), await authedClient()];

    for (const table of tables) {
      for (const client of clients) {
        const { error } = await client.from(table).delete().neq("x", "x");
        expect(error, `delete should fail on ${table}`).toBeTruthy();
      }
    }
  });
});
