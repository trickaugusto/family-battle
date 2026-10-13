/**
 * Gerador determinístico com semente (mulberry32). O servidor gera a semente
 * com `crypto.randomInt(0, 2 ** 32)` e grava em `tiebreak_seed`, então
 * qualquer sorteio pode ser reproduzido a partir dela.
 */
export interface Rng {
  /** Inteiro uniforme em [0, maxExclusive). */
  int(maxExclusive: number): number;
}

const UINT32 = 2 ** 32;

export function createRng(seed: number): Rng {
  if (!Number.isInteger(seed) || seed < 0 || seed >= UINT32) {
    throw new RangeError(`semente inválida: ${seed} (esperado inteiro em [0, 2^32))`);
  }
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  }

  return {
    int(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32) {
        throw new RangeError(`limite inválido: ${maxExclusive}`);
      }
      return Math.floor(next() * maxExclusive);
    },
  };
}

/** Fisher–Yates; devolve uma cópia embaralhada. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

/** Escolhe um item uniformemente. Lança com lista vazia. */
export function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error("pick: lista vazia");
  return items[rng.int(items.length)] as T;
}
