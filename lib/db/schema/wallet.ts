import { sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { ledgerReason } from "./enums";

export const wallets = pgTable("wallets", {
  participantId: uuid("participant_id").primaryKey(),
  eventId: uuid("event_id").notNull(),
  balance: integer("balance").notNull().default(0),
});

export const coinLedger = pgTable("coin_ledger", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  participantId: uuid("participant_id").notNull(),
  amount: integer("amount").notNull(),
  reason: ledgerReason("reason").notNull(),
  refType: text("ref_type"),
  refId: uuid("ref_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const actionKeys = pgTable("action_keys", {
  idempotencyKey: text("idempotency_key").primaryKey(),
  participantId: uuid("participant_id"),
  result: jsonb("result"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
