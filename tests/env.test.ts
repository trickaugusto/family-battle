import { describe, expect, it } from "vitest";

import { parseServerEnv } from "../lib/env";

describe("parseServerEnv", () => {
  it("should reject an incomplete env listing the missing variables", () => {
    expect(() => parseServerEnv({})).toThrowError(/DATABASE_URL/);
  });

  it("should accept a complete env", () => {
    const env = parseServerEnv({
      DATABASE_URL: "postgres://x",
      SUPABASE_SERVICE_ROLE_KEY: "k",
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "a",
    });
    expect(env.DATABASE_URL).toBe("postgres://x");
  });
});
