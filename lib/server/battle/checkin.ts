import "server-only";

import { sql } from "drizzle-orm";

import { withTx } from "../db";
import { adminEventId } from "../identity/admin";

export type CheckinStatus = "confirmed" | "absent" | "pending";

export type SetCheckinResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "wrong_phase" | "numbered" };

type DishRow = { event_id: string; phase: string; numbered: boolean };

/**
 * Só o organizador marca o check-in de um prato, e só durante a fase
 * `checkin`, até sortear a numeração (o check-in fecha ali). Confirma que o
 * prato é do evento do admin antes de gravar.
 */
export function setCheckin(input: {
  adminAuthUid: string;
  dishId: string;
  status: CheckinStatus;
}): Promise<SetCheckinResult> {
  return withTx(async (tx): Promise<SetCheckinResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const rows = await tx.execute<DishRow>(sql`
      select e.id as event_id, e.phase, g.tasting_seed is not null as numbered
      from dishes d
      join games g on g.id = d.game_id
      join events e on e.id = g.event_id
      where d.id = ${input.dishId}
      for update of d
    `);
    const dish = rows[0];
    if (!dish || dish.event_id !== eventId) return { ok: false, reason: "not_found" };
    if (dish.phase !== "checkin") return { ok: false, reason: "wrong_phase" };
    if (dish.numbered) return { ok: false, reason: "numbered" };

    await tx.execute(sql`update dishes set checkin = ${input.status} where id = ${input.dishId}`);
    return { ok: true };
  });
}
