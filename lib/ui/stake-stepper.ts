/**
 * Stepper do stake de apostas, puro (sem JSX, sem I/O). A conta da odd e os
 * limites canônicos vivem no servidor; aqui só impedimos o cliente de montar
 * um stake inválido (ex.: 0) que o servidor recusaria no zod.
 *
 * Faixa fixa do canvas: mínimo 10, teto 100, passo de 10, e nunca acima do
 * saldo. Com saldo < 10 não dá pra apostar (ver `canStartBet`).
 */
export const MIN_STAKE = 10;
export const MAX_STAKE = 100;
export const STAKE_STEP = 10;

/** Teto efetivo do stake: o menor entre o teto fixo (100) e o saldo. */
export function maxStakeFor(balance: number | null): number {
  if (balance === null) return MAX_STAKE;
  return Math.min(MAX_STAKE, balance);
}

export interface StepStakeInput {
  /** Stake atual no stepper. */
  current: number;
  /** +STAKE_STEP, −STAKE_STEP, ou 0 só pra reclampar quando o saldo mudou. */
  delta: number;
  /** Saldo conhecido, ou null quando ainda não chegou. */
  balance: number | null;
}

/**
 * Aplica o passo e trava o resultado em [MIN_STAKE, maxStakeFor(balance)].
 * Com `delta: 0` só reclampa o stake atual na faixa (útil quando o saldo caiu
 * abaixo do stake que estava selecionado).
 */
export function stepStake({ current, delta, balance }: StepStakeInput): number {
  const next = current + delta;
  const ceiling = maxStakeFor(balance);
  return Math.min(Math.max(next, MIN_STAKE), ceiling);
}

/** Só dá pra apostar se o saldo é conhecido e cobre o stake mínimo. */
export function canStartBet(balance: number | null): boolean {
  return balance !== null && balance >= MIN_STAKE;
}
