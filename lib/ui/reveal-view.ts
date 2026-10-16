import type { Phase } from "../game/types";

/** Último índice de sub-passo de uma revelação (0,1,2 → 3 passos). */
export const REVEAL_MAX_STEP = 2;

export interface RevealView {
  /** Rótulo do sub-passo atual. */
  label: string;
  /** Todos os rótulos, pros chips do painel. */
  steps: readonly string[];
  /** O sub-passo atual é o último? */
  isLast: boolean;
}

const STEPS: Partial<Record<Phase, readonly string[]>> = {
  qualif_revealed: ["Suspense", "Finalistas", "Apostas pagas"],
  grand_reveal: ["Suspense", "Campeão", "Quem fez"],
};

/**
 * Sub-passos de suspense de uma fase de revelação (B3): o admin avança
 * `events.reveal_step` pelo celular, e o celular dos participantes acompanha.
 * Devolve null fora das fases de revelação.
 */
export function revealView(phase: Phase, step: number): RevealView | null {
  const steps = STEPS[phase];
  if (!steps) return null;
  const clamped = Math.min(Math.max(step, 0), REVEAL_MAX_STEP);
  return { label: steps[clamped]!, steps, isLast: clamped >= REVEAL_MAX_STEP };
}
