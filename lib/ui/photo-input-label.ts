/**
 * Rótulo do botão do `<PhotoInput>`, derivado do estado do envio. Puro e
 * testável fora do navegador: o componente (que precisa de canvas e fetch) só
 * liga o estado a este rótulo. Erro volta a convidar a escolher — a mensagem
 * do erro aparece à parte, não no botão. Com uma foto já enviada
 * (`hasPhoto`), o convite vira "Trocar foto" em vez de "Escolher foto".
 */

export type PhotoStatus = "idle" | "uploading" | "done" | "error";

export function photoButtonLabel(status: PhotoStatus, hasPhoto = false): string {
  switch (status) {
    case "uploading":
      return "Enviando…";
    case "done":
      return "Foto enviada ✓";
    case "idle":
    case "error":
      return hasPhoto ? "Trocar foto" : "Escolher foto";
  }
}
