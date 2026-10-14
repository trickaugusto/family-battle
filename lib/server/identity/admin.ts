import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../db";

/**
 * Resolve o admin pelo aparelho e devolve o evento que ele administra, ou
 * null se o aparelho não estiver vinculado a um participante com role admin.
 * Reusada por toda ação de organizador (reset de PIN, pagar, renomear,
 * remover, pools, avançar fase).
 */
export async function adminEventId(tx: Tx, adminAuthUid: string): Promise<string | null> {
  const rows = await tx.execute<{ event_id: string }>(sql`
    select p.event_id
    from devices d
    join participants p on p.id = d.participant_id
    where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
  `);
  return rows[0]?.event_id ?? null;
}
