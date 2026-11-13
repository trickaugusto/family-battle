import { createRng, type Rng } from "./rng";

/**
 * Oscilação das odds (D19). Puro e determinístico: tudo sai da semente da
 * janela (`bet_windows.boost_seed`, escondida do cliente), então o servidor
 * reproduz a mesma oscilação na leitura e na hora de travar a aposta, e
 * ninguém de fora prevê o próximo pico.
 */

/** A odd oscila entre −10% e +10%. */
export const DRIFT_MAX_PCT = 10;
/** Cada valor dura um intervalo sorteado entre 5 e 15 s. */
export const DRIFT_MIN_MS = 5_000;
export const DRIFT_MAX_MS = 15_000;

/**
 * Pote inicial de cada opção: sorteado entre 60 e 120 (D23; antes 6–14). Com
 * pote maior, uma aposta de 100 não joga o mercado pro extremo.
 */
export const OPENING_STAKE_MIN = 60;
export const OPENING_STAKE_MAX = 120;

/**
 * Viés pro meio (D23): odd a partir de 4x oscila entre −10% e +3%; odd até
 * 1,6x, entre −3% e +10%. No meio, ±10% como antes.
 */
export const DRIFT_HIGH_BP = 40_000;
export const DRIFT_LOW_BP = 16_000;
export const DRIFT_LEAN_PCT = 3;

/** Salts pra separar os sorteios da mesma semente (turbinadas usam a semente pura). */
const BUCKET_SALT = 0x9e3779b9;
const PCT_SALT = 0x85ebca6b;

export interface DriftBucket {
  index: number;
  /** Desde a abertura da janela. */
  startMs: number;
  endMs: number;
}

export interface Drift {
  pct: number;
  /** Quando (desde a abertura) a oscilação desta opção muda. */
  changesAtMs: number;
}

function mix(a: number, b: number): number {
  let h = Math.imul(a ^ (a >>> 16), 0x45d9f3b) ^ b;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** FNV-1a de 32 bits: transforma o id da opção num número estável. */
function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Intervalo que contém `elapsedMs`. A sequência de durações vem da semente. */
export function driftBucketAt(seed: number, elapsedMs: number): DriftBucket {
  const t = Math.max(0, elapsedMs);
  const rng = createRng(mix(seed, BUCKET_SALT));
  let start = 0;
  for (let index = 0; ; index++) {
    const end = start + DRIFT_MIN_MS + rng.int(DRIFT_MAX_MS - DRIFT_MIN_MS + 1);
    if (t < end) return { index, startMs: start, endMs: end };
    start = end;
  }
}

/** Faixa da oscilação pra uma odd base (sem oscilação): o viés pro meio. */
function driftRange(baseOddBp: number | undefined): [number, number] {
  if (baseOddBp !== undefined && baseOddBp >= DRIFT_HIGH_BP) return [-DRIFT_MAX_PCT, DRIFT_LEAN_PCT];
  if (baseOddBp !== undefined && baseOddBp <= DRIFT_LOW_BP) return [-DRIFT_LEAN_PCT, DRIFT_MAX_PCT];
  return [-DRIFT_MAX_PCT, DRIFT_MAX_PCT];
}

/**
 * Oscilação (inteiro) da opção no instante, e quando ela muda. `baseOddBp` é
 * a odd da opção sem oscilação; sem ela, a faixa é simétrica (±10%).
 */
export function driftAt(seed: number, optionId: string, elapsedMs: number, baseOddBp?: number): Drift {
  const bucket = driftBucketAt(seed, elapsedMs);
  const rng = createRng(mix(mix(seed, PCT_SALT), mix(hashString(optionId), bucket.index)));
  const [lo, hi] = driftRange(baseOddBp);
  return { pct: lo + rng.int(hi - lo + 1), changesAtMs: bucket.endMs };
}

/** Pote inicial de uma opção ao abrir a janela. */
export function openingStake(rng: Rng): number {
  return OPENING_STAKE_MIN + rng.int(OPENING_STAKE_MAX - OPENING_STAKE_MIN + 1);
}
