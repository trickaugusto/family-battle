/** Direção da última variação de uma odd, pra setinha ↑/↓ ao lado do número. */
export type OddTrend = "up" | "down" | "flat";

/**
 * Compara a odd atual (`nextBp`) com a leitura anterior (`prevBp`) e diz se ela
 * subiu, caiu ou ficou igual — puro, sem I/O. Sem leitura anterior (`null`),
 * não há seta: devolve "flat". O celular tem a sua própria cópia disto; a TV
 * tem a dela (não importar uma da outra).
 */
export function oddTrend(prevBp: number | null, nextBp: number): OddTrend {
  if (prevBp === null) return "flat";
  if (nextBp > prevBp) return "up";
  if (nextBp < prevBp) return "down";
  return "flat";
}
