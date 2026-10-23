import { describe, expect, it } from "vitest";

import {
  GOLD_PERIOD_MS,
  goldAt,
  masterForMoment,
  momentIndexForPhase,
  silverOrder,
} from "../../lib/game/sponsorship";
import { PHASES } from "../../lib/game/types";

const named = (names: readonly string[]): { name: string }[] => names.map((name) => ({ name }));

describe("masterForMoment", () => {
  it("should rotate masters one per moment and wrap around", () => {
    const masters = named(["A", "B", "C"]);
    expect(masterForMoment(masters, 0)?.name).toBe("A");
    expect(masterForMoment(masters, 1)?.name).toBe("B");
    expect(masterForMoment(masters, 2)?.name).toBe("C");
    expect(masterForMoment(masters, 3)?.name).toBe("A");
    expect(masterForMoment(masters, 7)?.name).toBe("B");
  });

  it("should return null when there is no paid master", () => {
    expect(masterForMoment([], 0)).toBeNull();
    expect(masterForMoment([], 5)).toBeNull();
  });

  it("should treat a negative moment index as zero", () => {
    const masters = named(["A", "B"]);
    expect(masterForMoment(masters, -1)?.name).toBe("A");
    expect(masterForMoment(masters, -10)?.name).toBe("A");
  });
});

describe("momentIndexForPhase", () => {
  it("should keep the same master for the same phase", () => {
    const masters = named(["A", "B", "C"]);
    const a = masterForMoment(masters, momentIndexForPhase("grand_reveal"));
    const b = masterForMoment(masters, momentIndexForPhase("grand_reveal"));
    expect(a?.name).toBe(b?.name);
  });

  it("should be the position of the phase in PHASES", () => {
    expect(momentIndexForPhase("setup")).toBe(0);
    expect(momentIndexForPhase("closed")).toBe(PHASES.length - 1);
    expect(momentIndexForPhase("grand_reveal")).toBe(PHASES.indexOf("grand_reveal"));
  });
});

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
