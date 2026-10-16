import "server-only";

import { sql } from "drizzle-orm";

import { transitionCredits, type TransitionContext } from "../../../game/bonuses";
import { createRng, shuffle } from "../../../game/rng";
import type { Role } from "../../../game/types";
import type { Tx } from "../../db";
import { newSeed } from "../../draw/seed";
import { withIdempotency } from "../../idempotency";
import { applyCoins } from "../../ledger";
import { auctionGameId, loadEventContext } from "./context";

/** Sorteia a ordem da fila (semente gravada em `games.auction_seed`). */
async function shuffleQueue(tx: Tx, gameId: string): Promise<void> {
  const rows = await tx.execute<{ id: string; number: number }>(sql`
    select id, number from auction_items where game_id = ${gameId} and status = 'queued' order by number
  `);
  const seed = newSeed();
  await tx.execute(sql`update games set auction_seed = ${seed} where id = ${gameId}`);
  const order = shuffle(
    rows.map((r) => r.number),
    createRng(seed),
  );
  const idByNumber = new Map(rows.map((r) => [r.number, r.id]));
  for (const [i, number] of order.entries()) {
    await tx.execute(sql`update auction_items set queue_pos = ${i + 1} where id = ${idByNumber.get(number)!}`);
  }
}

/**
 * Entrada em `auction`: +100 pra todos, admin incluso (`transitionCredits`),
 * e a fila dos presentes sorteada com semente gravada. Idempotente por fase
 * (`phase:{eventId}:auction`).
 */
export async function applyAuctionStart(tx: Tx, eventId: string): Promise<void> {
  const { config } = await loadEventContext(tx, eventId);
  const gameId = await auctionGameId(tx, eventId);
  const people = await tx.execute<{ id: string; role: Role }>(sql`
    select id, role from participants where event_id = ${eventId}
  `);
  const ctx: TransitionContext = {
    participants: people.map((p) => ({ id: p.id, role: p.role })),
    confirmedCookIds: [],
  };
  await withIdempotency(tx, `phase:${eventId}:auction`, null, async () => {
    for (const c of transitionCredits("auction", ctx, config)) {
      await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
    }
    await shuffleQueue(tx, gameId);
    return { credited: ctx.participants.length };
  });
}
