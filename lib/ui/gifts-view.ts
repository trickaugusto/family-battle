import { stepStartBid, type StartBidRange } from "../game/auction-bids";
import { isAtOrAfter } from "../game/phases";
import type { Phase } from "../game/types";

export interface GiftsSummaryView {
  count: number;
  min: number;
  max: number;
  avg: number;
  sum: number;
}

/** Resumo do painel: "25 presentes · lance inicial de 10 a 30 · média 20 · soma 500". */
export function giftsSummaryLine(s: GiftsSummaryView, range: StartBidRange): string {
  const faixa = `lance inicial de ${range.min} a ${range.max}`;
  if (s.count === 0) return `Nenhum presente ainda · ${faixa}`;
  const qtd = `${s.count} ${s.count === 1 ? "presente" : "presentes"}`;
  return `${qtd} · ${faixa} · média ${s.avg} · soma ${s.sum}`;
}

/** O botão −/+ só fica ativo se o passo muda o valor (não está na borda). */
export function canStep(current: number, delta: 1 | -1, range: StartBidRange): boolean {
  return stepStartBid(current, delta, range) !== current;
}

export type GiftsEditMode = "full" | "add_only" | "read_only";

/** Antes do leilão tudo é editável; durante, só adicionar; encerrado, nada. */
export function giftsEditMode(phase: Phase): GiftsEditMode {
  if (phase === "closed") return "read_only";
  return isAtOrAfter(phase, "auction") ? "add_only" : "full";
}
