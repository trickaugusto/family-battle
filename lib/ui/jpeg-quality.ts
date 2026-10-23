/**
 * Qualidade do JPEG exportado pelo canvas no `<PhotoInput>`, por tipo de
 * imagem (D16). Puro e testável fora do navegador.
 *
 * Um logo de patrocinador precisa ficar nítido (bordas, texto), então sai com
 * qualidade maior; fotos de presente e sobremesa seguem a qualidade padrão,
 * que é boa o bastante e mantém o arquivo leve.
 */

/** Espelho de `PhotoKind` (`photo-input.tsx`) e de `MediaKind` (server-only). */
export type PhotoQualityKind = "sponsor-logo" | "gift" | "dish";

/** Qualidade padrão de foto (presente, sobremesa). */
export const PHOTO_QUALITY = 0.82;

/** Qualidade do logo: mais alta pra não borrar bordas e texto. */
export const LOGO_QUALITY = 0.92;

export function jpegQualityFor(kind: PhotoQualityKind): number {
  return kind === "sponsor-logo" ? LOGO_QUALITY : PHOTO_QUALITY;
}
