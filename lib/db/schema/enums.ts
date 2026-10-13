import { pgEnum } from "drizzle-orm/pg-core";

export const eventPhase = pgEnum("event_phase", [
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
]);

export const participantRole = pgEnum("participant_role", ["admin", "cook", "guest"]);
export const cookStatus = pgEnum("cook_status", ["active", "withdrawn"]);
export const deviceKind = pgEnum("device_kind", ["participant", "tv"]);
export const gameType = pgEnum("game_type", ["battle", "auction"]);

export const ledgerReason = pgEnum("ledger_reason", [
  "start",
  "organize",
  "cook",
  "vote",
  "podium",
  "bet_stake",
  "bet_win",
  "commission",
  "ingredient_hit",
  "auction_bonus",
  "auction_buy",
  "resale_buy",
  "resale_sell",
]);

export const itemStatus = pgEnum("item_status", ["available", "drawn"]);
export const drawKind = pgEnum("draw_kind", ["dessert", "ingredient"]);
export const checkinStatus = pgEnum("checkin_status", ["pending", "confirmed", "absent"]);
export const betStage = pgEnum("bet_stage", ["qualif", "final"]);
export const marketKind = pgEnum("market_kind", [
  "leader",
  "runner_up",
  "lantern",
  "controversial",
  "duel",
  "margin",
]);
export const marginKey = pgEnum("margin_key", ["tight", "blowout"]);

export const auctionStatus = pgEnum("auction_status", [
  "queued",
  "on_block",
  "sold",
  "unsold",
  "removed",
]);
export const sponsorTier = pgEnum("sponsor_tier", ["entrance", "master", "gold", "silver"]);
export const awardKind = pgEnum("award_kind", ["best_palate", "best_bettor", "fair_judge"]);
