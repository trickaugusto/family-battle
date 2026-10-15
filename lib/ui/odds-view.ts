import { BP, courageBonusPct, quoteOdd } from "../game/odds";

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

/** Bônus de coragem ativo e quanto falta pra cair de faixa, ou null depois de 3 min. */
export function courageBanner(elapsedMs: number): CourageBanner | null {
  const pct = courageBonusPct(elapsedMs);
  if (pct === 0) return null;
  // Faixas: [0,60s)=30, [60,120s)=20, [120,180s)=10.
  const boundaryMs = pct === 30 ? 60_000 : pct === 20 ? 120_000 : 180_000;
  return { pct, dropsInMs: boundaryMs - elapsedMs };
}
