/**
 * Tipos compartilhados do lib/game. São uniões literais próprias (sem import
 * do Drizzle) pra manter o módulo puro; um teste garante que espelham os enums
 * do banco.
 */

export const PHASES = [
  "setup",
  "draw_open",
  "draw_closed",
  "checkin",
  "tasting",
  "qualif_betting",
  "qualif_revealed",
  "final_voting",
  "final_betting",
  "grand_reveal",
  "auction",
  "closed",
] as const;

export type Phase = (typeof PHASES)[number];

export const MARKET_KINDS = [
  "leader",
  "runner_up",
  "lantern",
  "controversial",
  "duel",
  "margin",
] as const;

export type MarketKind = (typeof MARKET_KINDS)[number];

export type Stage = "qualif" | "final";

export type Role = "admin" | "cook" | "guest";

export type LedgerReason =
  | "start"
  | "organize"
  | "cook"
  | "vote"
  | "podium"
  | "bet_stake"
  | "bet_win"
  | "commission"
  | "ingredient_hit"
  | "auction_bonus"
  | "auction_buy"
  | "resale_buy"
  | "resale_sell";

/** Um movimento de moedas a aplicar (positivo = crédito, negativo = débito). */
export interface Credit {
  participantId: string;
  amount: number;
  reason: LedgerReason;
}
