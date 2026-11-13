import { ODD_MAX_BOOSTED_BP, ODD_MAX_BP, ODD_MIN_BP } from "./config";
import type { Stage } from "./types";

/** Odd em pontos-base inteiros: 1x = 10000 (igual ao numeric(8,4) do banco). */
export const BP = 10_000;

export type CourageBonus = 0 | 10 | 20 | 30;

export interface OddQuoteInput {
  /** Total do mercado, já incluindo a semente de cada opção. */
  marketTotal: number;
  /** Total da opção, já incluindo a semente. */
  optionTotal: number;
  slots: number;
  /**
   * Stake do bilhete. Não entra na conta (D23): a odd da tela é a que trava.
   * Fica no contrato só pra validar a entrada.
   */
  stake: number;
  /** Tempo desde a abertura da janela. */
  elapsedMs: number;
  /** Turbinada ativa na opção neste instante. */
  boosted: boolean;
  /** Fase da aposta: a final comprime a janela do bônus de coragem. */
  stage?: Stage;
  /** Oscilação do intervalo atual, inteiro em [−10, 10] (D19). Padrão 0. */
  driftPct?: number;
}

/** Cortes do bônus de coragem por fase (ms): a final usa metade do tempo. */
export const COURAGE_CUTOFFS_MS: Record<Stage, readonly [number, number, number]> = {
  qualif: [60_000, 120_000, 180_000],
  final: [30_000, 60_000, 90_000],
};

export interface OddQuote {
  oddBp: number;
  bonusPct: CourageBonus;
  boosted: boolean;
}

/**
 * Bônus de coragem: +30% / +20% / +10% em três faixas de tempo. Na
 * classificatória as faixas são de 60/120/180s; na final elas são comprimidas
 * pela metade (30/60/90s), já que a janela da final é mais curta.
 */
export function courageBonusPct(elapsedMs: number, stage: Stage = "qualif"): CourageBonus {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError(`tempo decorrido inválido: ${elapsedMs}`);
  }
  const [first, second, third] = COURAGE_CUTOFFS_MS[stage];
  if (elapsedMs < first) return 30;
  if (elapsedMs < second) return 20;
  if (elapsedMs < third) return 10;
  return 0;
}

function assertInt(name: string, value: number, min: number): void {
  if (!Number.isInteger(value) || value < min) {
    throw new RangeError(`${name} inválido: ${value}`);
  }
}

/**
 * Odd travada do bilhete, só com inteiros e um floor no fim:
 * floor(M·10000·(100+bônus)·(100+osc)·num / (vagas·O·100·100·den)), depois o
 * clamp. A própria stake não entra (D23): o bilhete trava a odd exibida.
 */
export function quoteOdd(input: OddQuoteInput): OddQuote {
  const { marketTotal, optionTotal, slots, stake, elapsedMs, boosted, stage = "qualif", driftPct = 0 } = input;
  assertInt("marketTotal", marketTotal, 1);
  assertInt("optionTotal", optionTotal, 1);
  assertInt("slots", slots, 1);
  assertInt("stake", stake, 0);
  if (!Number.isInteger(driftPct) || Math.abs(driftPct) > 100) throw new RangeError(`oscilação inválida: ${driftPct}`);

  const bonusPct = courageBonusPct(elapsedMs, stage);
  const [num, den] = boosted ? [3, 2] : [1, 1];
  const numerator = marketTotal * BP * (100 + bonusPct) * (100 + driftPct) * num;
  const denominator = slots * optionTotal * 100 * 100 * den;
  const raw = Math.floor(numerator / denominator);

  const max = boosted ? ODD_MAX_BOOSTED_BP : ODD_MAX_BP;
  const oddBp = Math.min(Math.max(raw, ODD_MIN_BP), max);
  return { oddBp, bonusPct, boosted };
}

/**
 * Odd da opção só pelo mercado (sem bônus, turbinada nem oscilação), com o
 * clamp normal. É a base do viés da oscilação (D23): TV, celular e servidor
 * usam a mesma, então a odd exibida e a travada batem.
 */
export function baseOddBp(input: { marketTotal: number; optionTotal: number; slots: number }): number {
  return quoteOdd({ ...input, stake: 0, elapsedMs: COURAGE_CUTOFFS_MS.qualif[2], boosted: false }).oddBp;
}

/** Pagamento do bilhete vencedor: floor(stake × odd), em moedas inteiras. */
export function payout(stake: number, oddBp: number): number {
  assertInt("stake", stake, 0);
  assertInt("oddBp", oddBp, 0);
  return Math.floor((stake * oddBp) / BP);
}

const NUMERIC_RE = /^(\d+)(?:\.(\d{1,4}))?$/;

/**
 * Converte `bets.locked_odd` (numeric(8,4), lido como string) em pontos-base
 * inteiros só com texto, sem multiplicar float (Number("1.1017") * 10000
 * daria 11016.999…).
 */
export function bpFromNumeric(value: string): number {
  const m = NUMERIC_RE.exec(value);
  if (!m) throw new RangeError(`odd numeric inválida: "${value}"`);
  const whole = Number(m[1]);
  const frac = Number((m[2] ?? "").padEnd(4, "0"));
  return whole * BP + frac;
}

/** Pontos-base → texto com 4 casas, pra gravar em numeric(8,4). */
export function bpToNumeric(bp: number): string {
  assertInt("oddBp", bp, 0);
  return `${Math.floor(bp / BP)}.${String(bp % BP).padStart(4, "0")}`;
}
