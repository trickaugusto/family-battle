import "server-only";

import { sql } from "drizzle-orm";

import { parseGameConfig, type GameConfig } from "../../game/config";
import { isAtOrAfter } from "../../game/phases";
import type { Phase, Role } from "../../game/types";
import type { Tx } from "../db";

export interface AuctionCtx {
  eventId: string;
  gameId: string;
  phase: Phase;
  config: GameConfig;
}

type Row = { event_id: string; game_id: string | null; phase: Phase; config: unknown };

function toCtx(row: Row | undefined): AuctionCtx | null {
  if (!row?.game_id) return null;
  return {
    eventId: row.event_id,
    gameId: row.game_id,
    phase: row.phase,
    config: parseGameConfig(row.config ?? {}),
  };
}

/**
 * Evento do admin + jogo do leilão. Trava a linha do jogo (`for update`), o
 * que serializa toda operação do leilão do mesmo evento (cadastro, venda,
 * sem lance): dois toques simultâneos nunca leem o mesmo "item atual".
 */
export async function adminAuction(
  tx: Tx,
  adminAuthUid: string,
): Promise<({ ok: true } & AuctionCtx) | { ok: false; reason: "forbidden" }> {
  const rows = await tx.execute<Row>(sql`
    select e.id as event_id, e.phase, e.config, g.id as game_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    join games g on g.event_id = e.id and g.type = 'auction'
    where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
    for update of g
  `);
  const ctx = toCtx(rows[0]);
  return ctx ? { ok: true, ...ctx } : { ok: false, reason: "forbidden" };
}

export interface BoundPerson extends AuctionCtx {
  participantId: string;
  role: Role;
}

/** Participante do aparelho + jogo do leilão do evento dele (sem trava). */
export async function boundPerson(tx: Tx, authUid: string): Promise<BoundPerson | null> {
  const rows = await tx.execute<Row & { participant_id: string; role: Role }>(sql`
    select p.id as participant_id, p.role, e.id as event_id, e.phase, e.config, g.id as game_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    join games g on g.event_id = e.id and g.type = 'auction'
    where d.auth_uid = ${authUid}
  `);
  const row = rows[0];
  const ctx = toCtx(row);
  return ctx && row ? { ...ctx, participantId: row.participant_id, role: row.role } : null;
}

/** Antes do leilão os presentes são livres pra editar; depois, não. */
export function beforeAuction(phase: Phase): boolean {
  return !isAtOrAfter(phase, "auction");
}
