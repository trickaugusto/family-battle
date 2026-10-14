import { describe, expect, it } from "vitest";

import { keepEntry, ledgerLabel } from "../../lib/ui/ledger-view";

describe("ledgerLabel", () => {
  it("should give a human label for known reasons", () => {
    expect(ledgerLabel("vote")).toBe("Questionário respondido");
    expect(ledgerLabel("bet_win")).toBe("Aposta certa");
    expect(ledgerLabel("ingredient_hit")).toBe("Palpites do ingrediente");
  });

  it("should fall back to the raw reason when unknown", () => {
    expect(ledgerLabel("mystery")).toBe("mystery");
  });
});

describe("keepEntry", () => {
  it("should keep everything on the all filter", () => {
    expect(keepEntry(-50, "all")).toBe(true);
    expect(keepEntry(100, "all")).toBe(true);
  });

  it("should keep only positives on gains and negatives on spends", () => {
    expect(keepEntry(100, "gains")).toBe(true);
    expect(keepEntry(-50, "gains")).toBe(false);
    expect(keepEntry(-50, "spends")).toBe(true);
    expect(keepEntry(100, "spends")).toBe(false);
  });
});
