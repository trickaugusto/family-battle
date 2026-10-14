import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { getAuthUid } from "../../../lib/server/session";

/** Monta um SupabaseClient falso cujo `auth.getClaims` devolve o resultado dado. */
function fakeClient(result: { data: unknown; error: unknown }): {
  client: SupabaseClient;
  getClaims: ReturnType<typeof vi.fn>;
} {
  const getClaims = vi.fn(async () => result);
  const client = { auth: { getClaims } } as unknown as SupabaseClient;
  return { client, getClaims };
}

describe("getAuthUid", () => {
  it("should resolve the auth uid from getClaims claims.sub", async () => {
    const { client } = fakeClient({ data: { claims: { sub: "user-123" } }, error: null });
    await expect(getAuthUid(client)).resolves.toBe("user-123");
  });

  it("should return null when getClaims returns no claims", async () => {
    const { client } = fakeClient({ data: null, error: null });
    await expect(getAuthUid(client)).resolves.toBeNull();
  });

  it("should return null when getClaims surfaces an error", async () => {
    const { client } = fakeClient({ data: null, error: { code: "refresh_token_not_found" } });
    await expect(getAuthUid(client)).resolves.toBeNull();
  });

  it("should resolve the same uid for repeated calls with the same session client", async () => {
    // `getAuthUid` delega a uma função memoizada por `React.cache()`, cujo
    // escopo de dedupe é o render do servidor. Fora de um render React (teste
    // unitário puro) o `cache()` age como passthrough, então aqui não dá para
    // afirmar "chamado uma vez" sem exercitar o framework. O que se garante no
    // runtime: para o mesmo client a resolução é estável e devolve o mesmo uid.
    const { client } = fakeClient({ data: { claims: { sub: "user-xyz" } }, error: null });
    const [first, second] = await Promise.all([getAuthUid(client), getAuthUid(client)]);
    expect(first).toBe("user-xyz");
    expect(second).toBe("user-xyz");
  });
});
