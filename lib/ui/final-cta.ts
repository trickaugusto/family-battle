import { buttonState, type ButtonState } from "./button-state";

/**
 * Deriva o estado do botão de ação do voto da final (rótulo / ocupado /
 * desabilitado) a partir da escolha de um finalista e do `pending` do
 * `useTransition`. Mantém a decisão fora do JSX, pra testar o comportamento.
 *
 * O rótulo é fixo ("Confirmar voto"); a regra fica no `disabled`: sem finalista
 * tocado o botão trava, e enquanto o voto está em voo ele fica ocupado. Os
 * demais estados do CTA (voto já dado, janela fechada, finalista, fase errada)
 * são telas inteiras resolvidas antes deste botão existir.
 */
export function finalCtaState(input: { pending: boolean; hasChoice: boolean }): ButtonState {
  return buttonState({
    pending: input.pending,
    idleLabel: "Confirmar voto",
    disabled: !input.hasChoice,
  });
}
