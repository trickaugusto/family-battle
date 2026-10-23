import "server-only";

import { sql } from "drizzle-orm";

import { checkNumbering } from "../../game/phases";
import { withTx } from "../db";
import { adminEventId } from "../identity/admin";
import { applyNumbering } from "./effects/tasting";
import { loadSnapshot } from "./snapshot";

export type NumberingResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" }
  | { ok: false; reason: "blocked"; kind: "blocking" | "needs_confirm"; messages: string[] };

/**
 * O organizador sorteia a numeração da degustação na cozinha, ainda no
 * check-in. Fecha o check-in (ausentes saem), numera e gera as opções; a
 * degustação só abre depois, pelo `advancePhase`. Uma vez só: o evento fica
 * travado durante a transação, então dois toques não numeram duas vezes.
 */
export function drawNumbering(input: { adminAuthUid: string; confirm: boolean; nowMs: number }): Promise<NumberingResult> {
  return withTx(async (tx): Promise<NumberingResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };
    await tx.execute(sql`select id from events where id = ${eventId} for update`);

    const check = checkNumbering(await loadSnapshot(tx, eventId, input.nowMs));
    if (check.blocking.length > 0) return { ok: false, reason: "blocked", kind: "blocking", messages: check.blocking };
    if (check.warnings.length > 0 && !input.confirm) {
      return { ok: false, reason: "blocked", kind: "needs_confirm", messages: check.warnings };
    }

    await applyNumbering(tx, eventId);
    return { ok: true };
  });
}
