import { describe, expect, it } from "vitest";

import { canStep, giftsEditMode, giftsSummaryLine } from "../../lib/ui/gifts-view";

const range = { min: 10, max: 30 };

describe("giftsSummaryLine", () => {
  it("should describe count, range, average and sum", () => {
    expect(giftsSummaryLine({ count: 25, min: 10, max: 30, avg: 20, sum: 500 }, range)).toBe(
      "25 presentes · lance inicial de 10 a 30 · média 20 · soma 500",
    );
  });

  it("should use the singular and handle no gifts", () => {
    expect(giftsSummaryLine({ count: 1, min: 15, max: 15, avg: 15, sum: 15 }, range)).toBe(
      "1 presente · lance inicial de 10 a 30 · média 15 · soma 15",
    );
    expect(giftsSummaryLine({ count: 0, min: 0, max: 0, avg: 0, sum: 0 }, range)).toBe(
      "Nenhum presente ainda · lance inicial de 10 a 30",
    );
  });
});

describe("canStep", () => {
  it("should disable the step at the range edges", () => {
    expect(canStep(10, -1, range)).toBe(false);
    expect(canStep(30, 1, range)).toBe(false);
    expect(canStep(20, 1, range)).toBe(true);
    expect(canStep(20, -1, range)).toBe(true);
  });
});

describe("giftsEditMode", () => {
  it("should allow full editing before the auction, only adding during it and nothing once closed", () => {
    expect(giftsEditMode("setup")).toBe("full");
    expect(giftsEditMode("grand_reveal")).toBe("full");
    expect(giftsEditMode("auction")).toBe("add_only");
    expect(giftsEditMode("closed")).toBe("read_only");
  });
});
