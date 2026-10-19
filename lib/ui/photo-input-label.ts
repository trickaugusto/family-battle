/**
 * Rótulo do botão do `<PhotoInput>`, derivado do estado do envio. Puro e
 * testável fora do navegador: o componente (que precisa de canvas e fetch) só
 * liga o estado a este rótulo. Erro volta a convidar a escolher — a mensagem
 * do erro aparece à parte, não no botão.
 */

export type PhotoStatus = "idle" | "uploading" | "done" | "error";

export function photoButtonLabel(status: PhotoStatus): string {
  switch (status) {
    case "uploading":
      return "Enviando…";
    case "done":
      return "Foto enviada ✓";
    case "idle":
    case "error":
      return "Escolher foto";
  }
}
