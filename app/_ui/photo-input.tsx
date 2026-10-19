"use client";

/**
 * Contrato do `<PhotoInput>` (Plano 7). Placeholder do coordenador: a Task 20
 * (W7) reescreve o corpo — escolher arquivo, validar com `isAcceptedImage`,
 * redimensionar com `fitWithin`, PUT na URL assinada de `requestUploadAction`
 * e gravar com `attachMediaAction`. A Task 18 (W6) só importa, pro logo do
 * patrocinador. **A assinatura abaixo é fixa:** quem mudar, quebra o outro.
 */

/** Espelho de `MEDIA_KINDS` (`lib/server/media/paths.ts` é server-only). */
export type PhotoKind = "sponsor-logo" | "gift" | "dish";

export interface PhotoInputProps {
  /** Código do evento, pro `attachMediaAction(code, …)`. */
  code: string;
  kind: PhotoKind;
  /** Id da linha dona da foto: patrocinador, presente ou prato. */
  targetId: string;
  /** Chamado depois do upload e da gravação do caminho no servidor. */
  onUploaded?: (path: string) => void;
}

export function PhotoInput({ kind, targetId }: PhotoInputProps) {
  return (
    <button type="button" disabled data-kind={kind} data-target={targetId}>
      Escolher foto
    </button>
  );
}
