import { describe, expect, it } from "vitest";

import { poolStatus } from "../../lib/ui/pools-view";

describe("poolStatus", () => {
  it("should mark the pool ok when the count reaches the minimum", () => {
    expect(poolStatus(14, 14)).toEqual({ ok: true, label: "mínimo 14" });
  });

  it("should mark it ok above the minimum", () => {
    expect(poolStatus(15, 14).ok).toBe(true);
  });

  it("should mark it short below the minimum", () => {
    expect(poolStatus(10, 14)).toEqual({ ok: false, label: "mínimo 14" });
  });
});
