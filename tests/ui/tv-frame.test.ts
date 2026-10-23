import { describe, expect, it } from "vitest";

import { tvScale } from "../../lib/ui/tv/frame";

describe("tvScale", () => {
  it("should keep 1 on a 1920x1080 screen", () => {
    expect(tvScale(1920, 1080)).toBe(1);
  });

  it("should shrink to fit the width on a 1366x768 screen", () => {
    expect(tvScale(1366, 768)).toBeCloseTo(1366 / 1920);
  });

  it("should fit the height when the window is wider than 16:9", () => {
    expect(tvScale(2560, 1080)).toBe(1);
  });

  it("should grow on a 4K screen", () => {
    expect(tvScale(3840, 2160)).toBe(2);
  });

  it("should fall back to 1 when the window size is unknown", () => {
    expect(tvScale(0, 0)).toBe(1);
  });
});
