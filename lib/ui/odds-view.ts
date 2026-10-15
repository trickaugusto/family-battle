import { BP, COURAGE_CUTOFFS_MS, courageBonusPct, quoteOdd } from "../game/odds";
import type { Stage } from "../game/types";

/** Pontos-base → "2,61x" (2 casas, vírgula). */
export function formatOdd(oddBp: number): string {
  return `${(oddBp / BP).toFixed(2).replace(".", ",")}x`;
}

export interface DisplayOddInput {
  marketTotal: number;
  optionTotal: number;
  slots: number;
  elapsedMs: number;
  boosted: boolean;
  /** Fase da aposta; a final comprime a janela do bônus de coragem. */
  stage?: Stage;
}

/** Odd exibida na grade: a fórmula pura com `stake = 0` (seção 6.1). */
export function displayOdd(input: DisplayOddInput): number {
  return quoteOdd({ ...input, stake: 0 }).oddBp;
}

/**
 * Feedback preventivo no cliente: só deixa travar a aposta se o saldo é
 * conhecido e cobre o stake. O servidor segue sendo a autoridade (a server
 * action revalida saldo/odds); isto só evita a tentativa que falharia.
 */
export function canPlaceBet({ stake, balance }: { stake: number; balance: number | null }): boolean {
  return balance !== null && stake <= balance;
}

export interface CourageBanner {
  pct: 10 | 20 | 30;
  dropsInMs: number;
}

/**
 * Bônus de coragem ativo e quanto falta pra cair de faixa, ou null depois da
 * última faixa. A final usa cortes mais curtos (metade da classificatória).
 */
export function courageBanner(elapsedMs: number, stage: Stage = "qualif"): CourageBanner | null {
  const pct = courageBonusPct(elapsedMs, stage);
  if (pct === 0) return null;
  const [first, second, third] = COURAGE_CUTOFFS_MS[stage];
  const boundaryMs = pct === 30 ? first : pct === 20 ? second : third;
  return { pct, dropsInMs: boundaryMs - elapsedMs };
}
