import type { Phase } from "../game/types";

export interface NextStep {
  chip: string;
  cta: string;
  to: Phase;
}

/**
 * Próxima etapa do painel do organizador no pré-evento. Só setup e draw_open
 * têm botão aqui; o resto do painel (dia do evento) é do Plano 5.
 */
export function nextStep(phase: Phase): NextStep | null {
  if (phase === "setup") {
    return { chip: "INSCRIÇÕES ABERTAS", cta: "Liberar sorteio", to: "draw_open" };
  }
  if (phase === "draw_open") {
    return { chip: "SORTEIO ABERTO", cta: "Fechar o sorteio e montar os pratos", to: "draw_closed" };
  }
  return null;
}
