import { pick, type Rng } from "./rng";
import { compareIds } from "./stats";

/** Pool de sobremesas: no mínimo 1,5 × cozinheiros, arredondado pra cima. */
export function minDessertPool(cooks: number): number {
  return Math.ceil(cooks * 1.5);
}

/** Pool de ingredientes: 1,5 × cozinheiros e no mínimo 4 (opções do palpite). */
export function minIngredientPool(cooks: number): number {
  return Math.max(minDessertPool(cooks), 4);
}

/**
 * Sorteia um item entre os disponíveis (já travados com FOR UPDATE pelo
 * servidor). Ids ordenados antes, pra a semente reproduzir o resultado.
 */
export function drawFrom(availableIds: readonly string[], rng: Rng): string {
  if (availableIds.length === 0) throw new Error("pool_empty");
  return pick([...availableIds].sort(compareIds), rng);
}

/** 1 re-roll por pessoa, somando sobremesa e ingrediente. */
export function canReroll(draws: readonly { isReroll: boolean }[]): boolean {
  return !draws.some((d) => d.isReroll);
}

/** Novo sorteio do re-roll, excluindo o item descartado. */
export function planReroll(currentId: string, availableIds: readonly string[], rng: Rng): string {
  const others = availableIds.filter((id) => id !== currentId);
  if (others.length === 0) throw new Error("no_alternative");
  return drawFrom(others, rng);
}
