import "server-only";

import { sql } from "drizzle-orm";

import type { Role } from "../../game/types";
import { withTx } from "../db";
import type { Tx } from "../db";

export type ResetResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "admin_by_script" };

type TargetRow = {
  event_id: string;
  role: Role;
};

/** Resolve o admin pelo aparelho e devolve o evento que ele administra. */
async function adminEvent(tx: Tx, adminAuthUid: string): Promise<string | null> {
  const rows = await tx.execute<{ event_id: string }>(sql`
    select p.event_id
    from devices d
    join participants p on p.id = d.participant_id
    where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
  `);
  return rows[0]?.event_id ?? null;
}

/**
 * Admin reseta o PIN de um participante (R1). Zera hash, erros e bloqueio, e
 * desvincula todos os aparelhos do alvo, fechando o R5 (quem "roubou" o nome
 * sai junto). O próprio admin não pode ser alvo (R4: PIN do admin é por script).
 */
export function resetPin(adminAuthUid: string, participantId: string): Promise<ResetResult> {
  return withTx(async (tx) => {
    const adminEventId = await adminEvent(tx, adminAuthUid);
    if (!adminEventId) return { ok: false, reason: "forbidden" };

    const targetRows = await tx.execute<TargetRow>(sql`
      select event_id, role from participants where id = ${participantId} for update
    `);
    const target = targetRows[0];
    if (!target) return { ok: false, reason: "not_found" };
    if (target.event_id !== adminEventId) return { ok: false, reason: "forbidden" };
    if (target.role === "admin") return { ok: false, reason: "admin_by_script" };

    await tx.execute(sql`
      update participants
      set pin_hash = null, pin_locked_until = null, pin_fails = 0
      where id = ${participantId}
    `);
    await tx.execute(sql`delete from devices where participant_id = ${participantId}`);
    return { ok: true };
  });
}
