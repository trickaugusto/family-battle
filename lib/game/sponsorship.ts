import { PHASES, type Phase } from "./types";

/**
 * Rodízio do patrocínio (D17): tudo é função pura, sem estado no banco. A TV e
 * o celular derivam o mesmo patrocinador do mesmo instante, então os dois
 * mostram sempre a mesma coisa.
 */

/** O carrossel ouro troca de patrocinador a cada 6 segundos. */
export const GOLD_PERIOD_MS = 6_000;

/**
 * Posição da fase em `PHASES`. É o "momento" que escolhe o master da vez: cada
 * fase tem um master fixo, então a chamada não pisca ao re-renderizar.
 */
export function momentIndexForPhase(phase: Phase): number {
  return PHASES.indexOf(phase);
}

/**
 * Master da vez, por rodízio em módulo sobre a posição do momento. Lista vazia
 * ⇒ null; índice negativo é tratado como 0 (começo do rodízio).
 */
export function masterForMoment<T>(masters: readonly T[], momentIndex: number): T | null {
  if (masters.length === 0) return null;
  const safe = momentIndex < 0 ? 0 : momentIndex;
  return masters[safe % masters.length] ?? null;
}

/**
 * Patrocinador ouro no instante `elapsedMs`, dirigido pelo relógio (nunca por
 * um índice próprio): troca a cada `periodMs`. Lista vazia ⇒ null.
 */
export function goldAt<T>(
  golds: readonly T[],
  elapsedMs: number,
  periodMs: number = GOLD_PERIOD_MS,
): T | null {
  if (golds.length === 0) return null;
  const safe = elapsedMs < 0 ? 0 : elapsedMs;
  const index = Math.floor(safe / periodMs) % golds.length;
  return golds[index] ?? null;
}

/**
 * Ordem estável da faixa prata, por nome, pra ela não pular quando a leitura
 * recarrega. Não muta a entrada.
 */
export function silverOrder<T extends { name: string }>(silvers: readonly T[]): T[] {
  return [...silvers].sort((a, b) => a.name.localeCompare(b.name));
}
