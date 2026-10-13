import { describe, expect, it } from "vitest";

import { anonClient, authedClient } from "./helpers";

/**
 * pin_hash fica fora do grant de SELECT: ninguém lê, nem anon nem
 * authenticated.
 */
describe("participants.pin_hash", () => {
  it("should not be readable by anon", async () => {
    const { error } = await anonClient().from("participants").select("pin_hash");
    expect(error).toBeTruthy();
  });

  it("should not be readable by authenticated", async () => {
    const client = await authedClient();
    const { error } = await client.from("participants").select("pin_hash");
    expect(error).toBeTruthy();
  });
});
