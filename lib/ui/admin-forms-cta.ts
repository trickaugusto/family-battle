import { buttonState, type ButtonState } from "./button-state";

/**
 * Estados derivados dos botões de ação dos formulários do organizador
 * (cadastros e participantes), fora do JSX pra testar o comportamento.
 * Cada função devolve o `ButtonState` canônico (`lib/ui/button-state.ts`),
 * usado com `<ButtonSpinner>` + `aria-busy` nos botões que disparam uma
 * server action.
 */

/**
 * Botão "Adicionar" dos formulários de sobremesa/ingrediente: desabilita
 * enquanto o nome está vazio e vira "Adicionando…" em voo.
 */
export function addPoolItemButton(input: { pending: boolean; hasName: boolean }): ButtonState {
  return buttonState({
    pending: input.pending,
    idleLabel: "Adicionar",
    pendingLabel: "Adicionando…",
    disabled: !input.hasName,
  });
}

/**
 * Botão de remover em dois toques: o primeiro arma a confirmação, o segundo
 * executa. A confirmação em si (`confirming`) é estado local do componente;
 * aqui só derivamos o rótulo e o estado de ocupado.
 */
export function removeConfirmButton(input: { pending: boolean; confirming: boolean }): ButtonState {
  return buttonState({
    pending: input.pending,
    idleLabel: input.confirming ? "Confirmar remoção" : "Remover",
    pendingLabel: "Removendo…",
  });
}

/** Botão "Salvar" do modal de renomear. */
export function renameSaveButton(input: { pending: boolean }): ButtonState {
  return buttonState({
    pending: input.pending,
    idleLabel: "Salvar",
    pendingLabel: "Salvando…",
  });
}

/**
 * Decide se o rename deve ir ao servidor: só quando o nome, já aparado, não
 * está vazio e difere do atual. Caso contrário o modal apenas fecha.
 */
export function shouldPersistRename(draft: string, currentName: string): boolean {
  const next = draft.trim();
  return next.length > 0 && next !== currentName;
}
