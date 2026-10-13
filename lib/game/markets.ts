import type { GameConfig } from "./config";
import type { MarketKind, Stage } from "./types";

export type MarginKey = "tight" | "blowout";

export type MarketOptionSpec = { dishId: string } | { key: MarginKey };

export interface MarketSpec {
  kind: MarketKind;
  options: MarketOptionSpec[];
}

const QUALIF_KINDS: readonly MarketKind[] = ["leader", "runner_up", "lantern", "controversial"];

/** Com menos de 5 pratos o Polêmico desliga sozinho. */
export const CONTROVERSIAL_MIN_DISHES = 5;

/**
 * Mercados a criar ao abrir a janela de apostas de uma fase. Só entram os
 * mercados ligados no evento; todo prato é opção em todo mercado da fase.
 */
export function marketsToOpen(
  stage: Stage,
  dishIds: readonly string[],
  config: GameConfig,
): MarketSpec[] {
  const enabled = new Set(config.enabledMarkets);
  const dishOptions = (): MarketOptionSpec[] => dishIds.map((dishId) => ({ dishId }));

  if (stage === "qualif") {
    return QUALIF_KINDS.filter((kind) => enabled.has(kind))
      .filter((kind) => kind !== "controversial" || dishIds.length >= CONTROVERSIAL_MIN_DISHES)
      .map((kind) => ({ kind, options: dishOptions() }));
  }

  if (dishIds.length !== 2) {
    throw new Error(`a final precisa de 2 pratos, recebeu ${dishIds.length}`);
  }
  const markets: MarketSpec[] = [];
  if (enabled.has("duel")) markets.push({ kind: "duel", options: dishOptions() });
  if (enabled.has("margin")) {
    markets.push({ kind: "margin", options: [{ key: "tight" }, { key: "blowout" }] });
  }
  return markets;
}
