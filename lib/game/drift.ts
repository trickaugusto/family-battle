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

/** Pote inicial de cada opção: sorteado entre 6 e 14 (antes, 10 pra todas). */
export const OPENING_STAKE_MIN = 6;
export const OPENING_STAKE_MAX = 14;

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

/** Oscilação (inteiro em [−10, 10]) da opção no instante, e quando ela muda. */
export function driftAt(seed: number, optionId: string, elapsedMs: number): Drift {
  const bucket = driftBucketAt(seed, elapsedMs);
  const rng = createRng(mix(mix(seed, PCT_SALT), mix(hashString(optionId), bucket.index)));
  return { pct: rng.int(2 * DRIFT_MAX_PCT + 1) - DRIFT_MAX_PCT, changesAtMs: bucket.endMs };
}

/** Pote inicial de uma opção ao abrir a janela. */
export function openingStake(rng: Rng): number {
  return OPENING_STAKE_MIN + rng.int(OPENING_STAKE_MAX - OPENING_STAKE_MIN + 1);
}
