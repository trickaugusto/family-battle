/**
 * Feedback do botão "Salvar" dos troféus, derivado do `pending` do
 * `useTransition` e do resultado da última gravação. Puro e testável fora do
 * navegador: o componente só guarda o `outcome` (reset pra "idle" ao editar,
 * "saved" quando a action devolve `ok`, "error" quando não) e o temporizador
 * de ~2 s que volta de "saved" pra "idle"; a decisão de rótulo/estado é aqui.
 *
 * Em voo (`pending`) o rótulo é sempre "…" e nem sucesso nem erro aparecem —
 * uma nova tentativa limpa o feedback anterior até ela terminar.
 */

export type SaveOutcome = "idle" | "saved" | "error";

export interface SaveFeedback {
  label: string;
  busy: boolean;
  saved: boolean;
  error: string | null;
}

const ERROR_MESSAGE = "Não deu pra salvar. Tente de novo.";

export function saveFeedback(input: { pending: boolean; outcome: SaveOutcome }): SaveFeedback {
  if (input.pending) {
    return { label: "…", busy: true, saved: false, error: null };
  }
  return {
    label: input.outcome === "saved" ? "Salvo ✓" : "Salvar",
    busy: false,
    saved: input.outcome === "saved",
    error: input.outcome === "error" ? ERROR_MESSAGE : null,
  };
}
