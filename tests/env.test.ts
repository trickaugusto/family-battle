import { expect, test } from "vitest";

import { parseServerEnv } from "../lib/env";

test("parseServerEnv rejeita env incompleto listando o que falta", () => {
  expect(() => parseServerEnv({})).toThrowError(/DATABASE_URL/);
});

test("parseServerEnv aceita env completo", () => {
  const env = parseServerEnv({
    DATABASE_URL: "postgres://x",
    SUPABASE_SERVICE_ROLE_KEY: "k",
    NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "a",
  });
  expect(env.DATABASE_URL).toBe("postgres://x");
});
