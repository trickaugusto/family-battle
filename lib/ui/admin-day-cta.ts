import { buttonState, type ButtonState } from "./button-state";

/**
 * Estado do botão de avançar a fase no painel do organizador (sem JSX, sem
 * I/O). Compartilhado por `advance-button.tsx` (pré-evento) e `day-panel.tsx`
 * (dia do evento), pra que o CTA de fase se comporte igual nos dois.
 *
 * Quando o servidor pede confirmação (R11), o rótulo vira "Avançar mesmo
 * assim" — a confirmação em si continua no componente, que reenvia a action
 * com `confirm`. O `pending` do `useTransition` deixa o botão ocupado e
 * desabilitado enquanto a ação está no ar.
 */
export function advanceCtaState(input: { pending: boolean; confirmable: boolean; cta: string }): ButtonState {
  return buttonState({
    pending: input.pending,
    idleLabel: input.confirmable ? "Avançar mesmo assim" : input.cta,
  });
}

/** Rótulo do botão que revela o próximo sub-passo de suspense. */
export function nextRevealLabel(nextStep: string): string {
  return `Mostrar: ${nextStep}`;
}

export type CtaEmphasis = "primary" | "secondary";

/**
 * Qual botão do painel é a ação principal agora, pra nunca haver dois verdes
 * iguais. Com sub-passos de revelação pendentes, "Mostrar: …" é o principal e
 * avançar a fase vira secundário (não pular o suspense sem querer). Com a
 * janela de apostas aberta, avançar é bloqueado pelo servidor, então o
 * principal é "Fechar apostas agora".
 */
export function dayCtaEmphasis(input: {
  revealsLeft: boolean;
  windowOpen: boolean;
}): { advance: CtaEmphasis; closeNow: CtaEmphasis } {
  if (input.windowOpen) return { advance: "secondary", closeNow: "primary" };
  return { advance: input.revealsLeft ? "secondary" : "primary", closeNow: "secondary" };
}
