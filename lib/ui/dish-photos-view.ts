/**
 * Andamento das fotos dos pratos pro organizador (card do sorteio fechado).
 * Puro, sem I/O: quem ainda falta vem primeiro, pra cobrar sem rolar a lista.
 */

export interface DishPhotoProgress<T> {
  sent: number;
  total: number;
  rows: T[];
}

export function dishPhotoProgress<T extends { photoUrl: string | null }>(
  dishes: readonly T[],
): DishPhotoProgress<T> {
  const missing = dishes.filter((d) => d.photoUrl === null);
  const sent = dishes.filter((d) => d.photoUrl !== null);
  return { sent: sent.length, total: dishes.length, rows: [...missing, ...sent] };
}
