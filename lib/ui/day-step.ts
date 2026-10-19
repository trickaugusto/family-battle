import type { Phase } from "../game/types";

export interface DayStep {
  /** Chip da fase atual no painel. */
  chip: string;
  /** Texto do botão de avançar. */
  cta: string;
  /** Fase de destino. */
  to: Phase;
  /** Fase de aposta: o painel mostra "fechar agora". */
  closeable: boolean;
  /**
   * Encerra o evento: o painel não mostra o botão grande, e sim um controle
   * discreto no fim, longe do "Vendido!", sempre com confirmação.
   */
  final: boolean;
}

/**
 * Próxima transição do painel do organizador no dia do evento, de
 * `draw_closed` até o leilão (`auction → closed`). Em `closed` devolve null.
 */
const STEPS: Partial<
  Record<Phase, Omit<DayStep, "closeable" | "final"> & { closeable?: boolean; final?: boolean }>
> = {
  draw_closed: { chip: "SORTEIO FECHADO", cta: "Abrir check-in", to: "checkin" },
  checkin: { chip: "CHECK-IN", cta: "Sortear numeração e começar a degustação", to: "tasting" },
  tasting: { chip: "DEGUSTAÇÃO E NOTAS", cta: "Fechar notas e abrir apostas", to: "qualif_betting" },
  qualif_betting: {
    chip: "APOSTAS DA CLASSIFICATÓRIA",
    cta: "Fechar apostas e revelar",
    to: "qualif_revealed",
    closeable: true,
  },
  qualif_revealed: { chip: "REVELAÇÃO DOS FINALISTAS", cta: "Abrir voto da final", to: "final_voting" },
  final_voting: { chip: "VOTO DA FINAL", cta: "Fechar voto e abrir apostas", to: "final_betting" },
  final_betting: {
    chip: "APOSTAS DA FINAL",
    cta: "Fechar apostas e ir pra revelação",
    to: "grand_reveal",
    closeable: true,
  },
  grand_reveal: { chip: "GRANDE REVELAÇÃO", cta: "Iniciar leilão", to: "auction" },
  auction: { chip: "LEILÃO", cta: "Encerrar leilão e evento", to: "closed", final: true },
};

export function dayStep(phase: Phase): DayStep | null {
  const step = STEPS[phase];
  if (!step) return null;
  return {
    chip: step.chip,
    cta: step.cta,
    to: step.to,
    closeable: step.closeable ?? false,
    final: step.final ?? false,
  };
}

/** Fases de revelação, onde o painel mostra os sub-passos de suspense (reveal_step). */
export function isRevealPhase(phase: Phase): boolean {
  return phase === "qualif_revealed" || phase === "grand_reveal";
}
