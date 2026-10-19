import { buttonState, type ButtonState } from "../../../../lib/ui/button-state";

/**
 * Deriva o estado do botão de ação do questionário de degustação (rótulo /
 * ocupado / desabilitado) a partir da posição no questionário e do pending do
 * `useTransition`. Mantém a decisão fora do JSX, pra testar o comportamento.
 *
 * - prato não-final: avança pro próximo, habilitado quando o prato atual fecha;
 * - último prato com tudo pronto: envia as notas (+20 moedas);
 * - último prato ainda faltando algum: avisa e trava.
 */
export function tastingCta(input: {
  pending: boolean;
  isLast: boolean;
  allDone: boolean;
  dishComplete: boolean;
}): ButtonState {
  const idleLabel = !input.isLast
    ? "Próximo prato"
    : input.allDone
      ? "Enviar notas · +20 moedas"
      : "Faltam pratos sem nota";

  return buttonState({
    pending: input.pending,
    idleLabel,
    disabled: !input.dishComplete || (input.isLast && !input.allDone),
  });
}
