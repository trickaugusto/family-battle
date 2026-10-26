import { describe, expect, it } from "vitest";

import { createTokenSource, type FetchedToken } from "../../lib/realtime/token";

function fakeFetch(tokens: FetchedToken[]): { fetch: () => Promise<FetchedToken>; calls: () => number } {
  let n = 0;
  return {
    fetch: async () => tokens[Math.min(n++, tokens.length - 1)]!,
    calls: () => n,
  };
}

describe("token source", () => {
  it("should fetch a token on first use", async () => {
    const f = fakeFetch([{ token: "a", expiresAtMs: 3_600_000 }]);
    const source = createTokenSource(f.fetch, () => 0);

    expect(await source()).toBe("a");
    expect(f.calls()).toBe(1);
  });

  it("should reuse the token until 60 s before it expires", async () => {
    let now = 0;
    const f = fakeFetch([{ token: "a", expiresAtMs: 3_600_000 }, { token: "b", expiresAtMs: 7_200_000 }]);
    const source = createTokenSource(f.fetch, () => now);

    await source();
    now = 3_600_000 - 60_001;
    expect(await source()).toBe("a");
    expect(f.calls()).toBe(1);
  });

  it("should fetch a new token within 60 s of expiry", async () => {
    let now = 0;
    const f = fakeFetch([{ token: "a", expiresAtMs: 3_600_000 }, { token: "b", expiresAtMs: 7_200_000 }]);
    const source = createTokenSource(f.fetch, () => now);

    await source();
    now = 3_600_000 - 60_000;
    expect(await source()).toBe("b");
    expect(f.calls()).toBe(2);
  });

  it("should share one request between concurrent callers", async () => {
    const f = fakeFetch([{ token: "a", expiresAtMs: 3_600_000 }]);
    const source = createTokenSource(f.fetch, () => 0);

    const [x, y] = await Promise.all([source(), source()]);
    expect([x, y]).toEqual(["a", "a"]);
    expect(f.calls()).toBe(1);
  });

  it("should try again after a failed request", async () => {
    let fail = true;
    const source = createTokenSource(async () => {
      if (fail) throw new Error("offline");
      return { token: "a", expiresAtMs: 3_600_000 };
    }, () => 0);

    await expect(source()).rejects.toThrow("offline");
    fail = false;
    expect(await source()).toBe("a");
  });
});
