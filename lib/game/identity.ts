/**
 * Regras puras de identidade: código do evento, formato do PIN e bloqueio por
 * tentativas. Sem I/O, sem relógio próprio — o `nowMs` sempre entra por fora.
 */

import type { Role } from "./types";

const CODE_RE = /^[A-HJKMNP-Z]{4}$/;

/** Trim + uppercase; devolve o código se casar o alfabeto do evento, senão null. */
export function normalizeEventCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

/** 6 dígitos pro admin, 4 pros demais. */
export function pinLength(role: Role): 4 | 6 {
  return role === "admin" ? 6 : 4;
}

/** Só dígitos, com o comprimento exigido pelo papel. */
export function isValidPin(pin: string, role: Role): boolean {
  return new RegExp(`^\\d{${pinLength(role)}}$`).test(pin);
}

export const PIN_MAX_FAILS = 5;
export const PIN_LOCK_MS = 600_000;

/** Bloqueado enquanto `lockedUntilMs` está no futuro. */
export function isLocked(lockedUntilMs: number | null, nowMs: number): boolean {
  return lockedUntilMs !== null && lockedUntilMs > nowMs;
}

/**
 * Registra um erro de PIN. No N-ésimo erro (`PIN_MAX_FAILS`), bloqueia por
 * `PIN_LOCK_MS` e zera o contador; antes disso só incrementa.
 */
export function registerPinFailure(
  fails: number,
  nowMs: number,
): { fails: number; lockedUntilMs: number | null } {
  const next = fails + 1;
  if (next >= PIN_MAX_FAILS) {
    return { fails: 0, lockedUntilMs: nowMs + PIN_LOCK_MS };
  }
  return { fails: next, lockedUntilMs: null };
}
