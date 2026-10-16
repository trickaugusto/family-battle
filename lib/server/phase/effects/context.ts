import "server-only";

import { sql } from "drizzle-orm";

import { parseGameConfig, type GameConfig } from "../../../game/config";
import type { Tx } from "../../db";

export interface EventContext {
  battleId: string;
  config: GameConfig;
}

/** Id do jogo de leilão do evento. */
export async function auctionGameId(tx: Tx, eventId: string): Promise<string> {
  const rows = await tx.execute<{ id: string }>(sql`
    select id from games where event_id = ${eventId} and type = 'auction'
  `);
  const id = rows[0]?.id;
  if (!id) throw new Error(`evento ${eventId} sem jogo de leilão`);
  return id;
}

/** Carrega o jogo de batalha e a config do evento, usados por quase todo efeito. */
export async function loadEventContext(tx: Tx, eventId: string): Promise<EventContext> {
  const rows = await tx.execute<{ battle_id: string; config: unknown }>(sql`
    select
      (select id from games where event_id = ${eventId} and type = 'battle') as battle_id,
      (select config from events where id = ${eventId}) as config
  `);
  const row = rows[0];
  if (!row?.battle_id) throw new Error(`evento ${eventId} sem jogo de batalha`);
  return { battleId: row.battle_id, config: parseGameConfig(row.config ?? {}) };
}
