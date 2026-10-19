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
