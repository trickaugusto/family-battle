import { describe, expect, it } from "vitest";

import { sessionCookieOptions } from "../../../lib/server/supabase/cookie-options";

describe("sessionCookieOptions", () => {
  it("should make the session cookie httpOnly and last 400 days", () => {
    const opts = sessionCookieOptions(false);
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(34_560_000);
  });

  it("should mark the cookie secure only in production", () => {
    expect(sessionCookieOptions(true).secure).toBe(true);
    expect(sessionCookieOptions(false).secure).toBe(false);
  });
});
