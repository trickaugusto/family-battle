import type { Phase } from "../game/types";


export interface RevealView {
  /** Rótulo do sub-passo atual. */
  label: string;
  /** Todos os rótulos, pros chips do painel. */
  steps: readonly string[];
  /** O sub-passo atual é o último? */
  isLast: boolean;
}

const STEPS: Partial<Record<Phase, readonly string[]>> = {
  // Sem "Apostas pagas": o pagamento já acontece quando a fase abre, então
  // revelar os finalistas encerra a revelação (igual à final).
  qualif_revealed: ["Suspense", "Finalistas"],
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
  const max = steps.length - 1;
  const clamped = Math.min(Math.max(step, 0), max);
  return { label: steps[clamped]!, steps, isLast: clamped >= max };
}

/** Último índice de sub-passo da fase (0 fora das revelações). */
export function revealMaxStep(phase: Phase): number {
  return (STEPS[phase]?.length ?? 1) - 1;
}
