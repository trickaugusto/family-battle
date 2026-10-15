export interface ButtonState {
  label: string;
  busy: boolean;
  disabled: boolean;
}

/**
 * Deriva o estado visual de um botão de ação a partir do `pending` do
 * `useTransition`. Centraliza a decisão de rótulo/ocupado/desabilitado para
 * que todos os botões de ação se comportem igual (sem JSX, sem I/O).
 */
export function buttonState(input: {
  pending: boolean;
  idleLabel: string;
  pendingLabel?: string;
  disabled?: boolean;
}): ButtonState {
  const busy = input.pending;
  const label = busy && input.pendingLabel ? input.pendingLabel : input.idleLabel;
  return { label, busy, disabled: busy || input.disabled === true };
}
