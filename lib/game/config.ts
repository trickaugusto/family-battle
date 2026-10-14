import { z } from "zod";

import { MARKET_KINDS } from "./types";

// Constantes fixas das regras (não configuráveis por evento).
export const ODD_MIN_BP = 11_000;
export const ODD_MAX_BP = 100_000;
export const ODD_MAX_BOOSTED_BP = 150_000;
export const OPTION_SEED = 10;
export const BOOST_DURATION_MS = 30_000;
export const ENTRY_FEE_CENTS = 1_000;
export const MIN_PRICE = 10;

const coin = z.number().int().nonnegative();
const positiveInt = z.number().int().positive();

// `.strict()` rejeita chave desconhecida: pega config em snake_case (que o
// zod antes descartava em silêncio) em vez de cair nos padrões sem avisar.
const coinsSchema = z
  .object({
    start: coin.default(100),
    organize: coin.default(50),
    cook: coin.default(50),
    vote: coin.default(20),
    ingredientHit: coin.default(10),
    podium: z.tuple([coin, coin, coin]).default((): [number, number, number] => [500, 300, 150]),
    auctionBonus: coin.default(100),
  })
  .strict();

const betsSchema = z
  .object({
    minStake: positiveInt.default(10),
    maxStake: positiveInt.default(100),
  })
  .strict()
  .refine((b) => b.minStake <= b.maxStake, { message: "minStake maior que maxStake" });

const windowsSchema = z
  .object({
    qualifMs: positiveInt.default(600_000),
    finalMs: positiveInt.default(300_000),
  })
  .strict();

const gameConfigSchema = z
  .object({
    coins: coinsSchema.prefault({}),
    bets: betsSchema.prefault({}),
    enabledMarkets: z.array(z.enum(MARKET_KINDS)).default(() => [...MARKET_KINDS]),
    windows: windowsSchema.prefault({}),
  })
  .strict();

/** Configuração do evento (`events.config`), já com os padrões aplicados. */
export type GameConfig = z.infer<typeof gameConfigSchema>;

/** Valida o jsonb de `events.config` e mescla com os valores padrão. Lança se inválido. */
export function parseGameConfig(raw: unknown): GameConfig {
  return gameConfigSchema.parse(raw);
}

export const DEFAULT_CONFIG: GameConfig = parseGameConfig({});
