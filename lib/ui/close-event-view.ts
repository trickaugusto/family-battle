/** Etapa do controle de encerrar o evento no painel do organizador. */
export type CloseStage = "idle" | "confirming";

export interface CloseEventView {
  question: string;
  back: string;
  confirm: string;
}

/**
 * Textos da confirmação de encerrar o evento (sempre pedida no cliente).
 * Quando o servidor avisa que ainda há presentes na fila (`needs_confirm`),
 * o botão vira "Encerrar mesmo assim". Parado (`idle`) não há o que mostrar.
 */
export function closeEventView(stage: CloseStage, serverAsksConfirm: boolean): CloseEventView | null {
  if (stage === "idle") return null;
  return {
    question: "Encerrar o evento? Não dá pra voltar.",
    back: "Voltar",
    confirm: serverAsksConfirm ? "Encerrar mesmo assim" : "Encerrar",
  };
}
