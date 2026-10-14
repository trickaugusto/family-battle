import "server-only";

import { sql } from "drizzle-orm";

import type { Role } from "../../game/types";
import { withTx } from "../db";
import { adminEventId } from "../identity/admin";

export type SetPaidResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "not_cook" };

type TargetRow = { event_id: string; role: Role };

/**
 * Só o organizador marca/desmarca pago (D9: ele confere o comprovante). O
 * alvo precisa ser do mesmo evento e ser cozinheiro.
 */
export function setPaid(input: {
  adminAuthUid: string;
  participantId: string;
  paid: boolean;
}): Promise<SetPaidResult> {
  return withTx(async (tx): Promise<SetPaidResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const rows = await tx.execute<TargetRow>(sql`
      select event_id, role from participants where id = ${input.participantId} for update
    `);
    const target = rows[0];
    if (!target) return { ok: false, reason: "not_found" };
    if (target.event_id !== eventId) return { ok: false, reason: "forbidden" };
    if (target.role !== "cook") return { ok: false, reason: "not_cook" };

    await tx.execute(sql`
      update participants set paid = ${input.paid} where id = ${input.participantId}
    `);
    return { ok: true };
  });
}
