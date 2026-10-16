import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { betStage, marginKey, marketKind } from "./enums";

export const betWindows = pgTable("bet_windows", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  stage: betStage("stage").notNull(),
  opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
  closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
  boostSeed: bigint("boost_seed", { mode: "number" }),
});

export const markets = pgTable("markets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  stage: betStage("stage").notNull(),
  kind: marketKind("kind").notNull(),
  slots: integer("slots").notNull().default(1),
  enabled: boolean("enabled").notNull().default(true),
  settledAt: timestamp("settled_at", { withTimezone: true }),
});

export const marketOptions = pgTable("market_options", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: uuid("market_id").notNull(),
  dishId: uuid("dish_id"),
  key: marginKey("key"),
  stakedTotal: integer("staked_total").notNull().default(10),
  realStaked: integer("real_staked").notNull().default(0),
});

export const bets = pgTable("bets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: uuid("market_id").notNull(),
  optionId: uuid("option_id").notNull(),
  participantId: uuid("participant_id").notNull(),
  stake: integer("stake").notNull(),
  lockedOdd: numeric("locked_odd", { precision: 8, scale: 4 }).notNull(),
  bonusPct: integer("bonus_pct").notNull().default(0),
  boosted: boolean("boosted").notNull().default(false),
  payout: integer("payout"),
  idempotencyKey: text("idempotency_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const boosts = pgTable("boosts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: uuid("market_id").notNull(),
  optionId: uuid("option_id").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
});
