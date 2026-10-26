import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("db module", () => {
  it("should load without server env so the build can collect route config", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.resetModules();

    await expect(import("../../lib/server/db")).resolves.toHaveProperty("db");
  });

  it("should still refuse to query without DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.resetModules();
    const { db } = await import("../../lib/server/db");

    expect(() => db.execute).toThrow(/DATABASE_URL/);
  });
});
