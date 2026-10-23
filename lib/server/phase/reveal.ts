import "server-only";

import { sql } from "drizzle-orm";

import { revealMaxStep } from "../../ui/reveal-view";
import type { Phase } from "../../game/types";
import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";

export type AdvanceRevealResult =
  | { ok: true; revealStep: number }
  | { ok: false; reason: "forbidden" | "wrong_phase" | "already_last" };

const REVEAL_PHASES = new Set(["qualif_revealed", "grand_reveal"]);

/**
 * O organizador avança o sub-passo de suspense (`events.reveal_step`) dentro
 * de uma fase de revelação, com teto no último sub-passo da fase (`revealMaxStep`). A TV/o celular dos
 * participantes só acompanham (B3).
 */
export function advanceReveal(input: { adminAuthUid: string }): Promise<AdvanceRevealResult> {
  return withTx(async (tx: Tx): Promise<AdvanceRevealResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const rows = await tx.execute<{ phase: string; reveal_step: number }>(sql`
      select phase, reveal_step from events where id = ${eventId} for update
    `);
    const ev = rows[0]!;
    if (!REVEAL_PHASES.has(ev.phase)) return { ok: false, reason: "wrong_phase" };
    if (ev.reveal_step >= revealMaxStep(ev.phase as Phase)) return { ok: false, reason: "already_last" };

    const next = ev.reveal_step + 1;
    await tx.execute(sql`update events set reveal_step = ${next} where id = ${eventId}`);
    return { ok: true, revealStep: next };
  });
}
