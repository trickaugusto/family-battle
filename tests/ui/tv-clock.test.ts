import { describe, expect, it } from "vitest";

import { serverClockNow } from "../../lib/ui/tv/clock";

describe("serverClockNow", () => {
  it("should equal the server instant right when the read arrives", () => {
    expect(serverClockNow(10_000, 500, 500)).toBe(10_000);
  });

  it("should advance with the local clock between polls", () => {
    expect(serverClockNow(10_000, 500, 3_500)).toBe(13_000);
  });

  it("should never go back when the local clock is behind the receive time", () => {
    expect(serverClockNow(10_000, 500, 100)).toBe(10_000);
  });
});
