import type { CheckinDish } from "../server/read/checkin";

export interface TastingTableRow {
  dishId: string;
  number: number;
  cookName: string;
  dessertName: string;
  photoUrl: string | null;
  ingredientName: string;
}

/**
 * Mapa da mesa pro organizador: número da degustação → prato (cozinheiro e
 * sobremesa), na ordem dos números, pra pôr a plaquinha certa na frente de
 * cada prato. Só os confirmados que já receberam número.
 */
export function tastingTable(dishes: readonly CheckinDish[]): TastingTableRow[] {
  return dishes
    .filter((d) => d.checkin === "confirmed" && d.tastingNumber !== null)
    .map((d) => ({ dishId: d.dishId, number: d.tastingNumber!, cookName: d.cookName, dessertName: d.dessertName, photoUrl: d.photoUrl, ingredientName: d.ingredientName }))
    .sort((a, b) => a.number - b.number);
}

/** A numeração já saiu? (o check-in fecha ali e a mesa aparece). */
export function isNumbered(dishes: readonly CheckinDish[]): boolean {
  return dishes.some((d) => d.tastingNumber !== null);
}

