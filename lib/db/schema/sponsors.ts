import { sql } from "drizzle-orm";
import { bigint, boolean, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { awardKind, sponsorTier } from "./enums";

export const sponsors = pgTable("sponsors", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull(),
  name: text("name").notNull(),
  slogan: text("slogan"),
  logoPath: text("logo_path"),
  tier: sponsorTier("tier").notNull(),
  priceCents: integer("price_cents"),
  paid: boolean("paid").notNull().default(false),
});

export const awards = pgTable("awards", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  kind: awardKind("kind").notNull(),
  sponsorId: uuid("sponsor_id"),
  prizeText: text("prize_text"),
  winnerId: uuid("winner_id"),
  tiebreakSeed: bigint("tiebreak_seed", { mode: "number" }),
});
