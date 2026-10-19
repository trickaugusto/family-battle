import type { Phase } from "../game/types";

/**
 * Regras puras do "Oferecimento master" no celular (regras de negócio §
 * Patrocinadores). Sem React e sem I/O: a UI só liga o relógio e o
 * `sessionStorage` nestes derivados, testáveis isolados.
 */

/** O cartão fecha sozinho em 5 segundos. */
export const MASTER_SECONDS = 5;

/**
 * Fases em que o master **não** aparece: o 1º minuto da janela de apostas tem
 * bônus de coragem, que vale mais pro participante que o anúncio. Entrar numa
 * delas é silêncio, mesmo sendo troca de fase.
 */
export const SILENT_PHASES: readonly Phase[] = ["qualif_betting", "final_betting"];

/**
 * Mostra o oferecimento master? Aparece na 1ª visita (sem fase vista) e a cada
 * troca de fase, desde que haja um master pago e a fase nova não seja de
 * aposta.
 */
export function shouldShowMaster(input: {
  phase: Phase;
  lastSeenPhase: Phase | null;
  hasMaster: boolean;
}): boolean {
  if (!input.hasMaster) return false;
  if ((SILENT_PHASES as readonly Phase[]).includes(input.phase)) return false;
  return input.lastSeenPhase !== input.phase;
}

/**
 * Segundos restantes do cartão, do relógio: 5 no início, 0 quando acaba, nunca
 * negativo.
 */
export function masterCountdown(startedAtMs: number, nowMs: number): number {
  const elapsed = Math.floor((nowMs - startedAtMs) / 1_000);
  const left = MASTER_SECONDS - elapsed;
  if (left < 0) return 0;
  if (left > MASTER_SECONDS) return MASTER_SECONDS;
  return left;
}
