import { describe, expect, it } from "vitest";

import { oddTrend } from "../../lib/ui/odd-trend";

describe("oddTrend", () => {
  it("should report up when the odd rose from the previous reading", () => {
    expect(oddTrend(26_100, 27_000)).toBe("up");
  });

  it("should report down when the odd fell from the previous reading", () => {
    expect(oddTrend(27_000, 26_100)).toBe("down");
  });

  it("should report flat when the odd did not change", () => {
    expect(oddTrend(26_100, 26_100)).toBe("flat");
  });

  it("should report flat when there is no previous reading", () => {
    expect(oddTrend(null, 26_100)).toBe("flat");
  });
});
