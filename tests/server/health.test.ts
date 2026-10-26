import { describe, expect, it } from "vitest";

import { checkHealth, pingDatabase } from "../../lib/server/health";

function request(authorization?: string): Request {
  return new Request("http://localhost/api/health", {
    headers: authorization ? { authorization } : {},
  });
}

function countingPing(): { ping: () => Promise<void>; calls: () => number } {
  let n = 0;
  return {
    ping: async () => {
      n += 1;
      await pingDatabase();
    },
    calls: () => n,
  };
}

describe("checkHealth", () => {
  it("should answer ok and touch the database with the cron secret", async () => {
    const db = countingPing();

    const res = await checkHealth(request("Bearer s3cret"), "s3cret", db.ping);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(db.calls()).toBe(1);
  });

  it("should refuse without the cron secret and not touch the database", async () => {
    const db = countingPing();

    const missing = await checkHealth(request(), "s3cret", db.ping);
    const wrong = await checkHealth(request("Bearer nope"), "s3cret", db.ping);

    expect([missing.status, wrong.status]).toEqual([401, 401]);
    expect(db.calls()).toBe(0);
  });

  it("should refuse when CRON_SECRET is not configured", async () => {
    const db = countingPing();

    const res = await checkHealth(request("Bearer undefined"), undefined, db.ping);

    expect(res.status).toBe(401);
    expect(db.calls()).toBe(0);
  });

  it("should not cache the answer", async () => {
    const res = await checkHealth(request(), "s3cret", countingPing().ping);

    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
