import { describe, expect, it } from "vitest";

import { type AdminRow, rowSubline, summarize } from "../../lib/ui/participants-view";

const rows: AdminRow[] = [
  { participantId: "a", name: "Patrick", role: "admin", paid: false, hasPin: true, devices: 2 },
  { participantId: "b", name: "Tia Lu", role: "cook", paid: true, hasPin: true, devices: 1 },
  { participantId: "c", name: "Vô Zé", role: "cook", paid: true, hasPin: false, devices: 0 },
  { participantId: "d", name: "Vó Nena", role: "guest", paid: false, hasPin: false, devices: 0 },
];

describe("summarize", () => {
  it("should count paid cooks and joined people", () => {
    const s = summarize(rows);
    expect(s.people).toBe(4);
    expect(s.cooks).toBe(2);
    expect(s.paid).toBe(2);
    expect(s.joined).toBe(2); // Patrick + Tia Lu têm PIN
  });
});

describe("rowSubline", () => {
  it("should pluralize the device count", () => {
    expect(rowSubline(rows[0]!)).toBe("Organizador · entrou · 2 aparelhos");
    expect(rowSubline(rows[1]!)).toBe("Cozinheiro · entrou · 1 aparelho");
  });

  it("should say ainda não entrou when there is no PIN", () => {
    expect(rowSubline(rows[2]!)).toContain("ainda não entrou");
    expect(rowSubline(rows[2]!)).toContain("0 aparelhos");
  });
});
