"use client";

import { useRef, useState } from "react";

import { fitWithin, isAcceptedImage } from "../../lib/ui/image-file";
import { photoButtonLabel, type PhotoStatus } from "../../lib/ui/photo-input-label";
import { attachMediaAction, requestUploadAction } from "../../lib/server/actions/media";
import styles from "./photo-input.module.css";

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

/** Compressão da imagem: lado maior ≤1280 (de `fitWithin`), JPEG 0,82. */
const JPEG_QUALITY = 0.82;

/** Lê o arquivo num `<img>` carregado, pra ter as dimensões reais. */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    img.src = url;
  });
}

/** Desenha a imagem reduzida num canvas e exporta JPEG. */
function toJpeg(img: HTMLImageElement): Promise<Blob> {
  const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("canvas"));
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode"))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

/**
 * `<PhotoInput>` (D16): escolhe uma foto, encolhe no navegador (o Free do
 * Supabase não transforma imagem), sobe pela URL assinada que o servidor emite
 * e grava o caminho na linha do alvo. O servidor é a autoridade: o cliente
 * nunca escolhe onde grava. Estados: "Escolher foto" → "Enviando…" → "Foto
 * enviada ✓"; erro vira mensagem no lugar, sem `alert`.
 */
export function PhotoInput({ code, kind, targetId, onUploaded }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<PhotoStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = status === "uploading";

  const upload = async (file: File): Promise<void> => {
    if (!isAcceptedImage(file.type, file.size)) {
      setStatus("error");
      setError("Use uma foto JPEG, PNG ou WebP de até 4 MB.");
      return;
    }
    setStatus("uploading");
    setError(null);
    try {
      const img = await loadImage(file);
      const jpeg = await toJpeg(img);

      const ticket = await requestUploadAction({ kind, id: targetId });
      if (!ticket.ok) throw new Error(ticket.reason);

      const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const put = await fetch(
        `${base}/storage/v1/object/upload/sign/event-media/${ticket.path}?token=${ticket.token}`,
        { method: "PUT", headers: { "content-type": "image/jpeg" }, body: jpeg },
      );
      if (!put.ok) throw new Error(`PUT ${put.status}`);

      const attached = await attachMediaAction(code, { kind, id: targetId });
      if (!attached.ok) throw new Error(attached.reason);

      setStatus("done");
      onUploaded?.(attached.path);
    } catch {
      setStatus("error");
      setError("Não deu pra enviar a foto. Tente de novo.");
    }
  };

  const onPick = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    // Permite reescolher o mesmo arquivo depois de um erro.
    event.target.value = "";
    if (file) void upload(file);
  };

  return (
    <div className={styles.wrap}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className={styles.file}
        onChange={onPick}
        disabled={busy}
      />
      <button
        type="button"
        className={styles.button}
        data-status={status}
        disabled={busy}
        aria-busy={busy}
        onClick={() => inputRef.current?.click()}
      >
        {photoButtonLabel(status)}
      </button>
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
