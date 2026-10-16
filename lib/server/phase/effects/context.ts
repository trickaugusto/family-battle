import "server-only";

import { sql } from "drizzle-orm";

import { parseGameConfig, type GameConfig } from "../../../game/config";
import type { Tx } from "../../db";

export interface EventContext {
  battleId: string;
  config: GameConfig;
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
