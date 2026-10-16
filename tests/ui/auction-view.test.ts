import { describe, expect, it } from "vitest";

import { richList } from "../../lib/ui/auction-view";

const ranking = Array.from({ length: 8 }, (_, i) => ({
  participantId: `p${i + 1}`,
  name: `Pessoa ${i + 1}`,
  balance: 800 - i * 50,
}));

describe("richList", () => {
  it("should show the top five and flag me when I am in it", () => {
    const rows = richList(ranking, "p2");
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(rows[1]).toEqual({ rank: 2, name: "Pessoa 2", balance: 750, me: true });
  });

  it("should append my own row with my real position when I am outside the top", () => {
    const rows = richList(ranking, "p7");
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 7]);
    expect(rows.at(-1)).toMatchObject({ name: "Pessoa 7", me: true });
  });
});
