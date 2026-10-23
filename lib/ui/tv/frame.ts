/** Tamanho em que as cenas da TV são desenhadas. */
export const TV_WIDTH = 1920;
export const TV_HEIGHT = 1080;

/**
 * Fator pra moldura de 1920×1080 caber na janela mantendo 16:9: o menor entre
 * largura e altura disponíveis. Janela de tamanho desconhecido (0) fica em 1.
 */
export function tvScale(windowWidth: number, windowHeight: number): number {
  if (windowWidth <= 0 || windowHeight <= 0) return 1;
  return Math.min(windowWidth / TV_WIDTH, windowHeight / TV_HEIGHT);
}
