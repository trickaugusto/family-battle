import { describe, expect, it } from "vitest";

import type { ResultRow } from "../../lib/server/read/reveal";
import { finalistCards, finalistsHeadline, potLines } from "../../lib/ui/tv/finalists-view";

function qualif(
  rank: number | null,
  dishNumber: number | null,
  score: number | null,
  photoUrl: string | null = null,
): ResultRow {
  return {
    dishId: `d${rank}`,
    dishNumber,
    stage: "qualif",
    rank,
    score,
    votes: null,
    authorName: null,
    dessert: null,
    photoUrl,
  };
}

describe("finalistsHeadline", () => {
  it("should ask who makes the final on the suspense step", () => {
    expect(finalistsHeadline(0)).toBe("Quem vai pra final?");
  });

  it("should announce the finalists once the finalists step is reached", () => {
    expect(finalistsHeadline(1)).toBe("Os finalistas são");
    expect(finalistsHeadline(2)).toBe("Os finalistas são");
  });
});

describe("finalistCards", () => {
  const results: ResultRow[] = [
    qualif(1, 3, 4.62, "https://signed/d1.jpg"),
    qualif(2, 6, 4.48, "https://signed/d2.jpg"),
    qualif(3, 8, 4.1),
    qualif(null, 1, null),
  ];

  it("should hide the finalists on the suspense step", () => {
    expect(finalistCards(results, 0)).toEqual([
      { label: "FINALISTA 1", number: null, score: "nota secreta", photoUrl: null },
      { label: "FINALISTA 2", number: null, score: "nota secreta", photoUrl: null },
    ]);
  });

  it("should show both finalists with their scores on the finalists step", () => {
    expect(finalistCards(results, 1)).toEqual([
      { label: "FINALISTA 1", number: 3, score: "nota 4,62", photoUrl: "https://signed/d1.jpg" },
      { label: "FINALISTA 2", number: 6, score: "nota 4,48", photoUrl: "https://signed/d2.jpg" },
    ]);
  });

  it("should keep only the top two ranks ordered by rank", () => {
    const shuffled: ResultRow[] = [qualif(2, 6, 4.48), qualif(1, 3, 4.62)];
    expect(finalistCards(shuffled, 1).map((c) => c.number)).toEqual([3, 6]);
  });

  it("should render a dash for a missing score", () => {
    expect(finalistCards([qualif(1, 3, null), qualif(2, 6, 4.48)], 1)[0]!.score).toBe("nota —");
  });

  it("should keep the photo null on the suspense step even when the finalist has one", () => {
    expect(finalistCards([qualif(1, 3, 4.62, "https://signed/d1.jpg")], 0)[0]!.photoUrl).toBeNull();
  });

  it("should carry a null photo when the finalist has none", () => {
    expect(finalistCards([qualif(1, 3, 4.62)], 1)[0]!.photoUrl).toBeNull();
  });
});

describe("potLines", () => {
  it("should render the pot as three lines", () => {
    expect(potLines({ potCents: 9000, firstCents: 8000, secondCents: 1000 })).toEqual([
      "Pote R$ 90",
      "1º R$ 80",
      "2º R$ 10 (inscrição de volta)",
    ]);
  });

  it("should render em dashes when there is no pot", () => {
    expect(potLines(null)).toEqual(["Pote —", "1º —", "2º —"]);
  });
});
