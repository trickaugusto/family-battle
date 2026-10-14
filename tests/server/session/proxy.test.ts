import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, isStaleSessionError, proxy } from "../../../proxy";

describe("proxy matcher", () => {
  it("should match /e/NTAU and skip _next/static", () => {
    const nextConfig = {};
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/e/NTAU" })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/_next/static/chunk.js" })).toBe(
      false,
    );
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/fonts/x.woff2" })).toBe(false);
  });
});

describe("proxy", () => {
  it("should pass through without creating a session when there is no cookie", async () => {
    const request = new NextRequest("https://x.test/e/NTAU");
    const response = await proxy(request);
    // next() devolve 200 sem Location e sem Set-Cookie de sessão nova.
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("isStaleSessionError", () => {
  it("should treat a missing refresh token as a stale session", () => {
    expect(isStaleSessionError({ code: "refresh_token_not_found" })).toBe(true);
  });

  it("should treat a bad JWT as a stale session", () => {
    expect(isStaleSessionError({ code: "bad_jwt" })).toBe(true);
  });

  it("should treat an invalid_jwt from getClaims as a stale session", () => {
    expect(isStaleSessionError({ code: "invalid_jwt" })).toBe(true);
  });

  it("should not treat other auth errors as stale", () => {
    expect(isStaleSessionError({ code: "over_request_rate_limit" })).toBe(false);
    expect(isStaleSessionError(null)).toBe(false);
  });
});
