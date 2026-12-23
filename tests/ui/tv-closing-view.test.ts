import { describe, expect, it } from "vitest";

import type { AwardRow, ClosingBalance, ClosingGift, ClosingRead } from "../../lib/server/read/closing";
import { awardLines, awardsSectionTitle, balanceRows, closingSubtitle, giftLine } from "../../lib/ui/tv/closing-view";

function award(over: Partial<AwardRow>): AwardRow {
  return {
    kind: "best_palate",
    title: "Paladar de ouro",
    winnerName: "Vó Nena",
    sponsorName: "Padaria da Vó",
    prizeText: null,
    ...over,
  };
}

describe("closingSubtitle", () => {
  it("should pluralize the sold gifts and the resales", () => {
    expect(closingSubtitle({ sold: 24, resales: 6 })).toBe(
      "Natal 2026 · leilão encerrado · 24 presentes vendidos · 6 revendas",
    );
    expect(closingSubtitle({ sold: 1, resales: 1 })).toBe(
      "Natal 2026 · leilão encerrado · 1 presente vendido · 1 revenda",
    );
    expect(closingSubtitle({ sold: 0, resales: 0 })).toBe(
      "Natal 2026 · leilão encerrado · 0 presentes vendidos · 0 revendas",
    );
  });
});

describe("giftLine", () => {
  const base: ClosingGift = {
    number: 4,
    price: 120,
    buyerName: "Tia Lu",
    openedName: "kit de canetas",
    photoUrl: null,
  };

  it("should describe the most expensive gift with and without a registered name", () => {
    expect(giftLine(base)).toBe("120 moedas · Tia Lu · era um kit de canetas");
    expect(giftLine({ ...base, openedName: null })).toBe("120 moedas · Tia Lu");
  });

  it("should return a dash when there is no gift", () => {
    expect(giftLine(null)).toBe("—");
  });
});

describe("awardLines", () => {
  it("should credit the sponsor of a trophy", () => {
    const rows = awardLines([
      award({ title: "Paladar de ouro", winnerName: "Vó Nena", sponsorName: "Padaria da Vó" }),
    ]);
    expect(rows).toEqual([
      {
        title: "Paladar de ouro",
        winner: "Vó Nena",
        why: "Mais acertos no palpite do ingrediente secreto · oferecido por Padaria da Vó",
      },
    ]);
  });

  it("should omit the sponsor clause when there is no sponsor", () => {
    const rows = awardLines([award({ sponsorName: null, kind: "best_bettor", title: "Rei ou rainha da aposta" })]);
    expect(rows[0]!.why).toBe("Maior lucro líquido nas apostas da batalha");
  });

  it("should say nobody won when a trophy has no winner", () => {
    const rows = awardLines([award({ winnerName: null, kind: "fair_judge", title: "Jurado justo", sponsorName: null })]);
    expect(rows[0]).toEqual({
      title: "Jurado justo",
      winner: "Ninguém levou",
      why: "Notas mais próximas da média do questionário de cada prato",
    });
  });
});

describe("balanceRows", () => {
  it("should format the final balances", () => {
    const balances: ClosingBalance[] = [
      { participantId: "p1", name: "Tia Lu", balance: 402 },
      { participantId: "p2", name: "Primo Leo", balance: 5 },
    ];
    expect(balanceRows(balances)).toEqual([
      { name: "Tia Lu", coins: "402" },
      { name: "Primo Leo", coins: "5" },
    ]);
  });
});

// Type guard: a full ClosingRead stays assignable to the view inputs.
const _sample: ClosingRead["counts"] = { sold: 1, resales: 0 };
void _sample;

describe("awardsSectionTitle", () => {
  it("should mention the sponsors when at least one trophy has a sponsor", () => {
    const awards = [award({ sponsorName: null }), award({ kind: "fair_judge", sponsorName: "Padaria da Vó" })];
    expect(awardsSectionTitle(awards)).toBe("TROFÉUS OFICIAIS · PRÊMIOS DOS PATROCINADORES");
  });

  it("should drop the sponsors part when no trophy has a sponsor", () => {
    const awards = [award({ sponsorName: null }), award({ kind: "fair_judge", sponsorName: null })];
    expect(awardsSectionTitle(awards)).toBe("TROFÉUS OFICIAIS");
    expect(awardsSectionTitle([])).toBe("TROFÉUS OFICIAIS");
  });
});
