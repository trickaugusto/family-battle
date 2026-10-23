import { describe, expect, it } from "vitest";

import { checkNumbering, checkTransition, isAtOrAfter, nextPhase, type PhaseSnapshot } from "../../lib/game/phases";
import { PHASES, type Phase } from "../../lib/game/types";

const clean: PhaseSnapshot = {
  phase: "setup",
  nowMs: 1_000,
  paidCooks: 10,
  unpaidCooks: 0,
  dessertPool: 15,
  ingredientPool: 15,
  cooksWithoutDraw: 0,
  confirmedDishes: 10,
  unconfirmedDishes: 0,
  qualifVoters: { expected: 14, completed: 14 },
  finalVoters: { expected: 12, voted: 12 },
  betWindowClosesAtMs: 500,
  auctionItems: { total: 25, queued: 0 },
  dishesNumbered: true,
};

const at = (phase: Phase, patch: Partial<PhaseSnapshot> = {}): PhaseSnapshot => ({
  ...clean,
  phase,
  ...patch,
});

describe("nextPhase", () => {
  it("should walk the 12 phases in order and stop after closed", () => {
    const walked: Phase[] = ["setup"];
    let p: Phase | null = "setup";
    while ((p = nextPhase(p)) !== null) walked.push(p);
    expect(walked).toEqual([...PHASES]);
  });

  it("should compare phase positions", () => {
    expect(isAtOrAfter("auction", "checkin")).toBe(true);
    expect(isAtOrAfter("checkin", "checkin")).toBe(true);
    expect(isAtOrAfter("draw_open", "checkin")).toBe(false);
  });
});

describe("checkTransition", () => {
  it("should block any transition other than the next phase", () => {
    expect(checkTransition(at("setup"), "checkin")).toEqual({
      blocking: ["Transição inválida: setup → checkin"],
      warnings: [],
    });
    expect(checkTransition(at("closed"), "setup").blocking).toEqual(["Transição inválida: closed → setup"]);
  });

  it("should block opening the draw when a pool is too small", () => {
    expect(checkTransition(at("setup", { dessertPool: 14 }), "draw_open").blocking).toEqual([
      "Pool de sobremesas tem 14; mínimo 15",
    ]);
    expect(checkTransition(at("setup", { ingredientPool: 3, paidCooks: 3 }), "draw_open").blocking).toEqual([
      "Pool de ingredientes tem 3; mínimo 5",
    ]);
  });

  it("should block opening the draw with fewer than 3 paid cooks", () => {
    expect(checkTransition(at("setup", { paidCooks: 2 }), "draw_open").blocking).toEqual([
      "Só 2 cozinheiros pagaram (mínimo 3)",
    ]);
    expect(checkTransition(at("setup", { paidCooks: 1 }), "draw_open").blocking).toEqual([
      "Só 1 cozinheiro pagou (mínimo 3)",
    ]);
  });

  it("should warn that unpaid cooks become guests", () => {
    expect(checkTransition(at("setup", { unpaidCooks: 2 }), "draw_open")).toEqual({
      blocking: [],
      warnings: ['2 cozinheiros não pagaram e vão virar "só come e vota"'],
    });
    expect(checkTransition(at("setup", { unpaidCooks: 1 }), "draw_open").warnings).toEqual([
      '1 cozinheiro não pagou e vai virar "só come e vota"',
    ]);
  });

  it("should block closing the draw while someone has not drawn", () => {
    expect(checkTransition(at("draw_open", { cooksWithoutDraw: 2 }), "draw_closed").blocking).toEqual([
      "2 cozinheiros ainda não sortearam",
    ]);
    expect(checkTransition(at("draw_open", { cooksWithoutDraw: 1 }), "draw_closed").blocking).toEqual([
      "1 cozinheiro ainda não sorteou",
    ]);
  });

  it("should block the tasting until the numbering was drawn", () => {
    expect(checkTransition(at("checkin", { dishesNumbered: false }), "tasting")).toEqual({
      blocking: ["Sorteie a numeração antes de começar a degustação"],
      warnings: [],
    });
    expect(checkTransition(at("checkin", { dishesNumbered: true }), "tasting")).toEqual({ blocking: [], warnings: [] });
  });

  it("should warn with singular and plural pending voters", () => {
    const qualif = (completed: number) =>
      checkTransition(at("tasting", { qualifVoters: { expected: 14, completed } }), "qualif_betting");
    expect(qualif(13)).toEqual({ blocking: [], warnings: ["1 pessoa ainda não respondeu"] });
    expect(qualif(11).warnings).toEqual(["3 pessoas ainda não responderam"]);
    const final = (voted: number) =>
      checkTransition(at("final_voting", { finalVoters: { expected: 12, voted } }), "final_betting");
    expect(final(11).warnings).toEqual(["1 pessoa ainda não votou"]);
    expect(final(9).warnings).toEqual(["3 pessoas ainda não votaram"]);
  });

  it("should block the reveal while the bet window is open and allow it at closesAtMs", () => {
    const open = { nowMs: 999, betWindowClosesAtMs: 1_000 };
    const closed = { nowMs: 1_000, betWindowClosesAtMs: 1_000 };
    expect(checkTransition(at("qualif_betting", open), "qualif_revealed").blocking).toEqual([
      "A janela de apostas ainda está aberta",
    ]);
    expect(checkTransition(at("qualif_betting", closed), "qualif_revealed").blocking).toEqual([]);
    expect(checkTransition(at("final_betting", open), "grand_reveal").blocking).toEqual([
      "A janela de apostas ainda está aberta",
    ]);
    expect(checkTransition(at("final_betting", closed), "grand_reveal").blocking).toEqual([]);
  });

  it("should block the reveal when no bet window exists", () => {
    expect(
      checkTransition(at("qualif_betting", { betWindowClosesAtMs: null }), "qualif_revealed").blocking,
    ).toEqual(["A janela de apostas não foi aberta"]);
  });

  it("should have no pending items for checkin and final_voting", () => {
    const none = { blocking: [], warnings: [] };
    expect(checkTransition(at("draw_closed"), "checkin")).toEqual(none);
    expect(checkTransition(at("qualif_revealed"), "final_voting")).toEqual(none);
  });

  it("should block the auction without gifts", () => {
    const empty = at("grand_reveal", { auctionItems: { total: 0, queued: 0 } });
    expect(checkTransition(empty, "auction").blocking).toEqual(["Cadastre pelo menos 1 presente do leilão."]);
    expect(checkTransition(at("grand_reveal"), "auction")).toEqual({ blocking: [], warnings: [] });
  });

  it("should warn when closing with gifts still queued", () => {
    const one = at("auction", { auctionItems: { total: 25, queued: 1 } });
    const many = at("auction", { auctionItems: { total: 25, queued: 4 } });
    expect(checkTransition(one, "closed")).toEqual({
      blocking: [],
      warnings: ["1 presente ainda na fila. Encerrar mesmo assim?"],
    });
    expect(checkTransition(many, "closed").warnings).toEqual(["4 presentes ainda na fila. Encerrar mesmo assim?"]);
  });

  it("should close without warnings when the queue is empty", () => {
    expect(checkTransition(at("auction"), "closed")).toEqual({ blocking: [], warnings: [] });
  });
});

describe("checkNumbering", () => {
  const before = (patch: Partial<PhaseSnapshot> = {}) => at("checkin", { dishesNumbered: false, ...patch });

  it("should block the numbering with fewer than 3 confirmed dishes and warn about absent ones", () => {
    expect(checkNumbering(before({ confirmedDishes: 2, unconfirmedDishes: 1 }))).toEqual({
      blocking: ["Só 2 pratos confirmados (mínimo 3)"],
      warnings: ["1 prato sem check-in vai sair da batalha"],
    });
  });

  it("should allow the numbering with enough confirmed dishes", () => {
    expect(checkNumbering(before())).toEqual({ blocking: [], warnings: [] });
  });

  it("should refuse to draw the numbering twice", () => {
    expect(checkNumbering(before({ dishesNumbered: true })).blocking).toEqual(["A numeração já foi sorteada"]);
  });

  it("should only draw the numbering during the check-in", () => {
    expect(checkNumbering(at("tasting", { dishesNumbered: false })).blocking).toEqual([
      "A numeração só sai durante o check-in",
    ]);
  });
});

