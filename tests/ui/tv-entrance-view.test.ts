import { describe, expect, it } from "vitest";

import { entryUrl, joinedLine, rosterMarks } from "../../lib/ui/tv/entrance-view";

describe("entryUrl", () => {
  it("should build the entry url from the origin and the code", () => {
    expect(entryUrl("https://familybattle.app", "KPQX")).toBe("https://familybattle.app/e/KPQX");
  });

  it("should not double the slash when the origin ends with one", () => {
    expect(entryUrl("https://familybattle.app/", "KPQX")).toBe("https://familybattle.app/e/KPQX");
  });
});

describe("rosterMarks", () => {
  it("should mark who already created a pin", () => {
    const marks = rosterMarks([
      { name: "Tia Lu", role: "guest", hasPin: true },
      { name: "Vô Zé", role: "cook", hasPin: false },
    ]);
    expect(marks).toEqual([
      { name: "Tia Lu", mark: "✓" },
      { name: "Vô Zé", mark: "" },
    ]);
  });

  it("should leave the admin out of the roster", () => {
    const marks = rosterMarks([
      { name: "Patrick", role: "admin", hasPin: true },
      { name: "Mãe", role: "guest", hasPin: true },
    ]);
    expect(marks).toEqual([{ name: "Mãe", mark: "✓" }]);
  });

  it("should order the roster by name", () => {
    const marks = rosterMarks([
      { name: "Vô Zé", role: "cook", hasPin: false },
      { name: "Bia", role: "guest", hasPin: true },
      { name: "Mãe", role: "guest", hasPin: false },
    ]);
    expect(marks.map((m) => m.name)).toEqual(["Bia", "Mãe", "Vô Zé"]);
  });
});

describe("joinedLine", () => {
  it("should format the joined counter", () => {
    expect(joinedLine(5, 12)).toBe("5 de 12");
  });
});
