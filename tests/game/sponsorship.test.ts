import { describe, expect, it } from "vitest";

import {
  GOLD_PERIOD_MS,
  goldAt,
  pickMaster,
  silverOrder,
} from "../../lib/game/sponsorship";

const named = (names: readonly string[]): { name: string }[] => names.map((name) => ({ name }));

describe("goldAt", () => {
  it("should advance the gold carousel every six seconds", () => {
    const golds = named(["G1", "G2", "G3"]);
    expect(GOLD_PERIOD_MS).toBe(6_000);
    expect(goldAt(golds, 0)?.name).toBe("G1");
    expect(goldAt(golds, 5_999)?.name).toBe("G1");
    expect(goldAt(golds, 6_000)?.name).toBe("G2");
    expect(goldAt(golds, 12_000)?.name).toBe("G3");
    expect(goldAt(golds, 18_000)?.name).toBe("G1");
  });

  it("should hold a single gold sponsor forever", () => {
    const golds = named(["Only"]);
    expect(goldAt(golds, 0)?.name).toBe("Only");
    expect(goldAt(golds, 999_999)?.name).toBe("Only");
  });

  it("should return null without any gold sponsor", () => {
    expect(goldAt([], 0)).toBeNull();
    expect(goldAt([], 10_000)).toBeNull();
  });
});

describe("silverOrder", () => {
  it("should order the silver band by name", () => {
    const silvers = named(["Zebra", "Alfa", "Mango"]);
    expect(silverOrder(silvers).map((s) => s.name)).toEqual(["Alfa", "Mango", "Zebra"]);
  });

  it("should not mutate the input", () => {
    const silvers = named(["Zebra", "Alfa"]);
    const copy = [...silvers];
    silverOrder(silvers);
    expect(silvers).toEqual(copy);
  });
});

describe("pickMaster", () => {
  const masters = named(["A", "B"]);

  it("should pick each master according to the random draw", () => {
    expect(pickMaster(masters, () => 0)?.name).toBe("A");
    expect(pickMaster(masters, () => 0.49)?.name).toBe("A");
    expect(pickMaster(masters, () => 0.5)?.name).toBe("B");
    expect(pickMaster(masters, () => 0.999)?.name).toBe("B");
  });

  it("should always pick the only master when there is one", () => {
    expect(pickMaster(named(["A"]), () => 0.9)?.name).toBe("A");
  });

  it("should return null without masters", () => {
    expect(pickMaster([], () => 0.3)).toBeNull();
  });

  it("should stay inside the list even when the draw returns 1", () => {
    expect(pickMaster(masters, () => 1)?.name).toBe("B");
  });
});
