import { sql } from "drizzle-orm";
import { bigint, boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import {
  cookStatus,
  deviceKind,
  eventPhase,
  gameType,
  participantRole,
} from "./enums";

export const families = pgTable("families", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const members = pgTable("members", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  familyId: uuid("family_id").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  familyId: uuid("family_id").notNull(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  phase: eventPhase("phase").notNull().default("setup"),
  revealStep: integer("reveal_step").notNull().default(0),
  config: jsonb("config").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const games = pgTable("games", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull(),
  type: gameType("type").notNull(),
  status: text("status").notNull().default("pending"),
  config: jsonb("config").notNull().default({}),
  tastingSeed: bigint("tasting_seed", { mode: "number" }),
  auctionSeed: bigint("auction_seed", { mode: "number" }),
});

export const participants = pgTable("participants", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull(),
  memberId: uuid("member_id").notNull(),
  role: participantRole("role").notNull(),
  cookStatus: cookStatus("cook_status"),
  paid: boolean("paid").notNull().default(false),
  pinHash: text("pin_hash"),
  pinFails: integer("pin_fails").notNull().default(0),
  pinLockedUntil: timestamp("pin_locked_until", { withTimezone: true }),
  hasPin: boolean("has_pin").generatedAlwaysAs(sql`pin_hash is not null`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const devices = pgTable("devices", {
  authUid: uuid("auth_uid").primaryKey(),
  eventId: uuid("event_id").notNull(),
  participantId: uuid("participant_id"),
  kind: deviceKind("kind").notNull().default("participant"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
