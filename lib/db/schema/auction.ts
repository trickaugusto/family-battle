import { sql } from "drizzle-orm";
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { auctionStatus } from "./enums";

export const auctionItems = pgTable("auction_items", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: uuid("game_id").notNull(),
  number: integer("number").notNull(),
  queuePos: integer("queue_pos").notNull(),
  startBid: integer("start_bid").notNull().default(10),
  status: auctionStatus("status").notNull().default("queued"),
  passCount: integer("pass_count").notNull().default(0),
  buyerId: uuid("buyer_id"),
  price: integer("price"),
  ownerId: uuid("owner_id"),
  openedName: text("opened_name"),
  openedPhotoPath: text("opened_photo_path"),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  listedPrice: integer("listed_price"),
  soldAt: timestamp("sold_at", { withTimezone: true }),
  passedAt: timestamp("passed_at", { withTimezone: true }),
});

export const resales = pgTable("resales", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  itemId: uuid("item_id").notNull(),
  sellerId: uuid("seller_id").notNull(),
  buyerId: uuid("buyer_id").notNull(),
  price: integer("price").notNull(),
  idempotencyKey: text("idempotency_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
