import { describe, expect, it } from "vitest";

import type { Sponsor, SponsorTier } from "../../lib/server/read/sponsors";
import {
  TIER_LABELS,
  awardTitle,
  sponsorsSummaryLine,
  tierHint,
  tierSlots,
} from "../../lib/ui/sponsors-view";

function sponsor(partial: Partial<Sponsor> & { tier: SponsorTier; paid: boolean }): Sponsor {
  return {
    id: partial.id ?? "s1",
    name: partial.name ?? "Padaria da Vó",
    slogan: partial.slogan ?? null,
    logoUrl: partial.logoUrl ?? null,
    tier: partial.tier,
    paid: partial.paid,
    priceCents: partial.priceCents ?? null,
  };
}

describe("TIER_LABELS", () => {
  it("should label every tier", () => {
    const tiers: SponsorTier[] = ["entrance", "master", "gold", "silver"];
    expect(tiers.map((t) => TIER_LABELS[t])).toEqual(["Entrada", "Master", "Ouro", "Prata"]);
  });
});

describe("tierSlots", () => {
  it("should mark the entrance tier as full with one sponsor", () => {
    expect(tierSlots("entrance", 1).full).toBe(true);
  });

  it("should keep the other tiers open", () => {
    expect(tierSlots("entrance", 0).full).toBe(false);
    expect(tierSlots("master", 5).full).toBe(false);
    expect(tierSlots("gold", 9).full).toBe(false);
    expect(tierSlots("silver", 99).full).toBe(false);
  });
});

describe("sponsorsSummaryLine", () => {
  it("should summarize how many sponsors are paid", () => {
    const all: Sponsor[] = [
      sponsor({ tier: "entrance", paid: true }),
      sponsor({ tier: "master", paid: true }),
      sponsor({ tier: "gold", paid: true }),
      sponsor({ tier: "silver", paid: false }),
    ];
    expect(sponsorsSummaryLine(all)).toBe("4 patrocinadores · 3 pagos");
  });

  it("should use the singular and handle no sponsors", () => {
    expect(sponsorsSummaryLine([sponsor({ tier: "entrance", paid: false })])).toBe(
      "1 patrocinador · 0 pagos",
    );
    expect(sponsorsSummaryLine([])).toBe("Nenhum patrocinador ainda");
  });
});

describe("awardTitle", () => {
  it("should title the three trophies", () => {
    expect(awardTitle("best_palate")).toBe("Paladar de ouro");
    expect(awardTitle("best_bettor")).toBe("Rei ou rainha da aposta");
    expect(awardTitle("fair_judge")).toBe("Jurado justo");
  });
});

describe("tierHint", () => {
  it("should hint where each tier shows up", () => {
    const tiers: SponsorTier[] = ["entrance", "master", "gold", "silver"];
    for (const tier of tiers) {
      expect(tierHint(tier).length).toBeGreaterThan(0);
    }
    expect(tierSlots("entrance", 0).hint.length).toBeGreaterThan(0);
  });
});
