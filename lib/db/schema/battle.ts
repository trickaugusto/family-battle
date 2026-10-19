import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  integer,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { betStage, checkinStatus, drawKind, itemStatus } from "./enums";

export const desserts = pgTable("desserts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  name: text("name").notNull(),
  recipeUrl: text("recipe_url"),
  recipeText: text("recipe_text"),
  photoPath: text("photo_path"),
  status: itemStatus("status").notNull().default("available"),
});

export const ingredients = pgTable("ingredients", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  name: text("name").notNull(),
  status: itemStatus("status").notNull().default("available"),
});

export const draws = pgTable("draws", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  participantId: uuid("participant_id").notNull(),
  kind: drawKind("kind").notNull(),
  dessertId: uuid("dessert_id"),
  ingredientId: uuid("ingredient_id"),
  isReroll: boolean("is_reroll").notNull().default(false),
  discardedAt: timestamp("discarded_at", { withTimezone: true }),
  seed: bigint("seed", { mode: "number" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dishes = pgTable("dishes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  tastingNumber: integer("tasting_number"),
  dessertName: text("dessert_name"),
  checkin: checkinStatus("checkin").notNull().default("pending"),
  /** Caminho no bucket `event-media` (privado); a URL é assinada no servidor. */
  photoPath: text("photo_path"),
});

export const dishSecrets = pgTable("dish_secrets", {
  dishId: uuid("dish_id").primaryKey(),
  cookId: uuid("cook_id").notNull(),
  dessertId: uuid("dessert_id").notNull(),
  ingredientId: uuid("ingredient_id").notNull(),
});

export const dishGuessOptions = pgTable("dish_guess_options", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  dishId: uuid("dish_id").notNull(),
  position: smallint("position").notNull(),
  ingredientName: text("ingredient_name").notNull(),
});

export const ratings = pgTable("ratings", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  voterId: uuid("voter_id").notNull(),
  dishId: uuid("dish_id").notNull(),
  tasty: smallint("tasty").notNull(),
  looks: smallint("looks").notNull(),
  creative: smallint("creative").notNull(),
  faithful: smallint("faithful").notNull(),
  ingredientGuess: smallint("ingredient_guess").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const finalVotes = pgTable("final_votes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  voterId: uuid("voter_id").notNull(),
  dishId: uuid("dish_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const results = pgTable("results", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  dishId: uuid("dish_id").notNull(),
  stage: betStage("stage").notNull(),
  score: numeric("score", { precision: 8, scale: 4 }),
  rank: integer("rank"),
  tastyAvg: numeric("tasty_avg", { precision: 8, scale: 4 }),
  tiebreakSeed: bigint("tiebreak_seed", { mode: "number" }),
});
