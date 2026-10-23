import { describe, expect, it } from "vitest";

import type { Sponsor } from "../../lib/server/read/sponsors";
import type { ResultRow } from "../../lib/server/read/reveal";
import {
  duelCards,
  duelVotesLabel,
  grandSponsorLine,
  marginLabel,
  podiumRows,
} from "../../lib/ui/tv/grand-view";

function sponsor(name: string, paid: boolean): Sponsor {
  return { id: name, name, slogan: null, logoUrl: null, tier: "master", paid, priceCents: null };
}

function row(
  stage: string,
  rank: number | null,
  dishNumber: number | null,
  score: number | null,
  votes: number | null,
  authorName: string | null,
  dessert: string | null,
  photoUrl: string | null = null,
): ResultRow {
  return { dishId: `${stage}-${rank}`, dishNumber, stage, rank, score, votes, authorName, dessert, photoUrl };
}

// Final: campeão (rank 1) e vice (rank 2) com votes = contagem do duelo.
// Classificatória: rank 3 pro bronze do pódio. authorName/dessert/votes saem a
// partir do grand_reveal (votes é null fora da final).
const results: ResultRow[] = [
  row("final", 1, 3, null, 9, "Tia Lu", "Pavlova de frutas vermelhas", "https://signed/f1.jpg"),
  row("final", 2, 6, null, 5, "Tio Rafa", "Banoffee", "https://signed/f2.jpg"),
  row("qualif", 1, 3, 4.62, null, "Tia Lu", "Pavlova de frutas vermelhas", "https://signed/f1.jpg"),
  row("qualif", 2, 6, 4.48, null, "Tio Rafa", "Banoffee", "https://signed/f2.jpg"),
  row("qualif", 3, 5, 4.1, null, "Vô Zé", "Quindim", "https://signed/q3.jpg"),
  row("qualif", 4, 1, 3.9, null, "Prima Bia", "Pudim de leite"),
];

const COINS = [500, 300, 150] as const;

describe("grandSponsorLine", () => {
  it("should credit the master sponsor of the grand reveal", () => {
    expect(grandSponsorLine(sponsor("Padaria da Vó", true))).toBe(
      "A grande revelação é oferecida por Padaria da Vó",
    );
  });

  it("should omit the sponsor line without a paid master", () => {
    expect(grandSponsorLine(null)).toBeNull();
    expect(grandSponsorLine(sponsor("Padaria da Vó", false))).toBeNull();
  });
});

describe("duelCards", () => {
  it("should keep the champion hidden on the suspense step", () => {
    const cards = duelCards(results, 0);
    expect(cards).toEqual([
      { kicker: "FINALISTA", number: null, votes: null },
      { kicker: "FINALISTA", number: null, votes: null },
    ]);
  });

  it("should name the champion and the runner-up once revealed", () => {
    const cards = duelCards(results, 1);
    expect(cards).toEqual([
      { kicker: "CAMPEÃO", number: 3, votes: 9 },
      { kicker: "VICE", number: 6, votes: 5 },
    ]);
  });
});

describe("marginLabel", () => {
  it("should label a wide margin as a landslide", () => {
    expect(marginLabel(4)).toBe("LAVADA");
    expect(marginLabel(3)).toBe("LAVADA");
  });

  it("should not label a narrow margin", () => {
    expect(marginLabel(2)).toBeNull();
    expect(marginLabel(1)).toBeNull();
    expect(marginLabel(0)).toBeNull();
  });
});

describe("podiumRows", () => {
  const pot = { potCents: 9000, firstCents: 8000, secondCents: 1000 };

  it("should pay money only to the first two of the podium", () => {
    const rows = podiumRows(results, pot, COINS);
    expect(rows.map((r) => r.money)).toEqual(["R$ 80", "R$ 10", "—"]);
  });

  it("should award 500, 300 and 150 coins down the podium", () => {
    const rows = podiumRows(results, pot, COINS);
    expect(rows.map((r) => r.coins)).toEqual(["+500 moedas", "+300 moedas", "+150 moedas"]);
  });

  it("should place final first and second then the qualifier third", () => {
    const rows = podiumRows(results, pot, COINS);
    expect(rows.map((r) => [r.pos, r.name, r.number])).toEqual([
      [1, "Tia Lu", 3],
      [2, "Tio Rafa", 6],
      [3, "Vô Zé", 5],
    ]);
  });

  it("should show dashes for money when there is no pot", () => {
    const rows = podiumRows(results, null, COINS);
    expect(rows.map((r) => r.money)).toEqual(["—", "—", "—"]);
  });

  it("should carry each dish photo down the podium when present", () => {
    const rows = podiumRows(results, pot, COINS);
    expect(rows.map((r) => r.photoUrl)).toEqual([
      "https://signed/f1.jpg",
      "https://signed/f2.jpg",
      "https://signed/q3.jpg",
    ]);
  });

  it("should carry a null photo when a podium dish has none", () => {
    const noPhotos: ResultRow[] = [
      row("final", 1, 3, null, 9, "Tia Lu", "Pavlova"),
      row("final", 2, 6, null, 5, "Tio Rafa", "Banoffee"),
      row("qualif", 3, 5, 4.1, null, "Vô Zé", "Quindim"),
    ];
    expect(podiumRows(noPhotos, pot, COINS).map((r) => r.photoUrl)).toEqual([null, null, null]);
  });
});

describe("duelVotesLabel", () => {
  it("should hide the count during the suspense", () => {
    expect(duelVotesLabel(null)).toBe("? votos");
  });

  it("should use the singular for one vote", () => {
    expect(duelVotesLabel(1)).toBe("1 voto");
  });

  it("should use the plural for zero or many votes", () => {
    expect(duelVotesLabel(0)).toBe("0 votos");
    expect(duelVotesLabel(3)).toBe("3 votos");
  });
});
