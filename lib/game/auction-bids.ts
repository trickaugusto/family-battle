import { MIN_PRICE, type GameConfig } from "./config";
import type { Rng } from "./rng";

/** Passo do lance inicial (mesmo incremento da gritaria). */
export const START_BID_STEP = 5;
/** Teto do lance inicial: % do piso do votante (D12). */
export const START_BID_CAP_PCT = 15;

export interface StartBidRange {
  min: number;
  max: number;
}

/**
 * Menor saldo de quem participou chegando no leilão, sem contar apostas:
 * início + questionário + bônus do leilão (220 no padrão).
 */
export function voterFloor(config: GameConfig): number {
  return config.coins.start + config.coins.vote + config.coins.auctionBonus;
}

/**
 * Faixa permitida do lance inicial: de 10 até 15% do piso, arredondado pra
 * baixo em múltiplos de 5. Acompanha a recalibragem das moedas.
 */
export function startBidRange(config: GameConfig): StartBidRange {
  const cap = Math.floor((voterFloor(config) * START_BID_CAP_PCT) / 100 / START_BID_STEP) * START_BID_STEP;
  return { min: MIN_PRICE, max: Math.max(MIN_PRICE, cap) };
}

function steps(range: StartBidRange): number[] {
  const out: number[] = [];
  for (let v = range.min; v <= range.max; v += START_BID_STEP) out.push(v);
  return out;
}

/** Um lance inicial uniforme entre os múltiplos de 5 da faixa. */
export function randomStartBid(range: StartBidRange, rng: Rng): number {
  const values = steps(range);
  return values[rng.int(values.length)] as number;
}

/** Um lance inicial por presente, cada um sorteado na faixa. */
export function randomStartBids(count: number, range: StartBidRange, rng: Rng): number[] {
  return Array.from({ length: count }, () => randomStartBid(range, rng));
}

/** Ajuste manual (−/+): anda 5 e satura nas bordas da faixa. */
export function stepStartBid(current: number, delta: 1 | -1, range: StartBidRange): number {
  const next = current + delta * START_BID_STEP;
  return Math.min(range.max, Math.max(range.min, next));
}

export function isValidStartBid(value: number, range: StartBidRange): boolean {
  return (
    Number.isInteger(value) &&
    value >= range.min &&
    value <= range.max &&
    (value - range.min) % START_BID_STEP === 0
  );
}
