import "server-only";

import { sql } from "drizzle-orm";

import { transitionCredits, type TransitionContext } from "../../../game/bonuses";
import type { Role } from "../../../game/types";
import { withIdempotency } from "../../idempotency";
import { applyCoins } from "../../ledger";
import type { Tx } from "../../db";
import { loadEventContext } from "./context";

/**
 * Entrada em `checkin`: +100 pra todos e +50 pro admin (`transitionCredits`).
 * Idempotente por fase (`phase:{eventId}:checkin`) pra um replay não creditar
 * de novo. Cada crédito passa por `applyCoins` (trava a carteira + ledger).
 */
export async function applyCheckin(tx: Tx, eventId: string): Promise<void> {
  const { config } = await loadEventContext(tx, eventId);
  const people = await tx.execute<{ id: string; role: Role }>(sql`
    select id, role from participants where event_id = ${eventId}
  `);
  const ctx: TransitionContext = {
    participants: people.map((p) => ({ id: p.id, role: p.role })),
    confirmedCookIds: [],
  };
  await withIdempotency(tx, `phase:${eventId}:checkin`, null, async () => {
    for (const c of transitionCredits("checkin", ctx, config)) {
      await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
    }
    return { credited: ctx.participants.length };
  });
}
