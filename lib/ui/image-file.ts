/**
 * Regras da foto antes de subir (D16). Puro: o cliente usa pra decidir e pra
 * redimensionar no canvas, o servidor usa pra validar o que foi pedido.
 *
 * O plano Free do Supabase não tem transformação de imagem, então quem
 * encolhe é o navegador — por isso o limite de lado e o de tamanho moram aqui,
 * num lugar testável, e não espalhados pela UI.
 */

/** Lado maior da imagem depois de encolher. */
export const MAX_EDGE = 1280;

/** Teto do arquivo escolhido (antes de encolher): 4 MB. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** O que a câmera de um celular produz. */
export const ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

export interface Size {
  width: number;
  height: number;
}

/**
 * Encolhe pra caber num quadrado de `max`, mantendo a proporção. Nunca
 * aumenta: foto pequena sobe como está. Arredonda pra pixel inteiro, com piso
 * de 1 (uma imagem muito fina não pode virar altura zero).
 */
export function fitWithin(width: number, height: number, max: number = MAX_EDGE): Size {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** O arquivo escolhido serve? (formato aceito e tamanho dentro do teto) */
export function isAcceptedImage(mime: string, bytes: number): boolean {
  if (!(ACCEPTED_MIME as readonly string[]).includes(mime)) return false;
  return bytes > 0 && bytes <= MAX_UPLOAD_BYTES;
}
