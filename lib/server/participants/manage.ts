import "server-only";

import { sql } from "drizzle-orm";

import { normalizeName } from "../../game/registration";
import type { Role } from "../../game/types";
import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";

export type RenameResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "invalid_name" | "name_taken" };

export type RemoveResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "is_admin" };

type TargetRow = { event_id: string; role: Role; member_id: string };

async function loadTarget(tx: Tx, participantId: string): Promise<TargetRow | null> {
  const rows = await tx.execute<TargetRow>(sql`
    select event_id, role, member_id from participants where id = ${participantId} for update
  `);
  return rows[0] ?? null;
}

/** Organizador renomeia o membro do participante alvo (D8, juiz). */
export function renameParticipant(input: {
  adminAuthUid: string;
  participantId: string;
  name: string;
}): Promise<RenameResult> {
  // Autoridade primeiro: a validação do nome só vem depois de confirmar admin.
  const name = normalizeName(input.name);
  return withTx(async (tx): Promise<RenameResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const target = await loadTarget(tx, input.participantId);
    if (!target) return { ok: false, reason: "not_found" };
    if (target.event_id !== eventId) return { ok: false, reason: "forbidden" };
    if (name === null) return { ok: false, reason: "invalid_name" };

    // Checa o nome com um SELECT antes do UPDATE: capturar o 23505 dentro da
    // transação a deixaria em estado abortado, e o commit re-lançaria o erro.
    const clash = await tx.execute<{ id: string }>(sql`
      select id from members
      where family_id = (select family_id from members where id = ${target.member_id})
        and name = ${name}
        and id <> ${target.member_id}
    `);
    if (clash.length > 0) return { ok: false, reason: "name_taken" };

    await tx.execute(sql`
      update members set name = ${name} where id = ${target.member_id}
    `);
    return { ok: true };
  });
}

/** Organizador remove o participante (D8). Cascata apaga carteira e extrato. */
export function removeParticipant(input: {
  adminAuthUid: string;
  participantId: string;
}): Promise<RemoveResult> {
  return withTx(async (tx): Promise<RemoveResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const target = await loadTarget(tx, input.participantId);
    if (!target) return { ok: false, reason: "not_found" };
    if (target.event_id !== eventId) return { ok: false, reason: "forbidden" };
    if (target.role === "admin") return { ok: false, reason: "is_admin" };

    await tx.execute(sql`delete from participants where id = ${input.participantId}`);
    return { ok: true };
  });
}
