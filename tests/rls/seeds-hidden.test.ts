import { afterAll, describe, expect, it } from "vitest";

import { testSql } from "../db/helpers";
import { anonClient, authedClient } from "./helpers";

/**
 * As sementes determinísticas (`games.tasting_seed`, `bet_windows.boost_seed`)
 * NÃO podem ser lidas pelo cliente: com a semente de tasting dá pra deduzir o
 * ingrediente secreto de cada prato, e com a de boost dá pra prever as
 * turbinadas. Só o service role (servidor) as lê.
 */

afterAll(async () => {
  await testSql.end();
});

describe("games.tasting_seed", () => {
  it("should not be readable by anon", async () => {
    const { error } = await anonClient().from("games").select("tasting_seed");
    expect(error).toBeTruthy();
  });

  it("should not be readable by authenticated", async () => {
    const client = await authedClient();
    const { error } = await client.from("games").select("tasting_seed");
    expect(error).toBeTruthy();
  });

  it("should still allow reading the public columns of games", async () => {
    const { error } = await anonClient().from("games").select("id, type, status");
    expect(error).toBeNull();
  });
});

describe("bet_windows.boost_seed", () => {
  it("should not be readable by anon", async () => {
    const { error } = await anonClient().from("bet_windows").select("boost_seed");
    expect(error).toBeTruthy();
  });

  it("should not be readable by authenticated", async () => {
    const client = await authedClient();
    const { error } = await client.from("bet_windows").select("boost_seed");
    expect(error).toBeTruthy();
  });

  it("should still allow reading the public columns of bet_windows", async () => {
    const { error } = await anonClient().from("bet_windows").select("id, stage, opens_at, closes_at");
    expect(error).toBeNull();
  });
});
