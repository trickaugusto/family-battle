import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../../db";
import { computeAndStoreAwards } from "../../awards/compute";
import { withIdempotency } from "../../idempotency";
import { auctionGameId } from "./context";

/**
 * Entrada em `closed`: o leilão encerra (o que sobrou na fila vira `unsold`)
 * e a vitrine fecha (todo anúncio sai). Idempotente por fase.
 * Os troféus vêm depois, sob chave própria: o bloco do leilão não muda e uma
 * segunda entrada em `closed` não troca vencedor nem reescreve a semente.
 */
export async function applyClose(tx: Tx, eventId: string): Promise<void> {
  const gameId = await auctionGameId(tx, eventId);
  await withIdempotency(tx, `phase:${eventId}:closed`, null, async () => {
    const unsold = await tx.execute<{ id: string }>(sql`
      update auction_items set status = 'unsold'
      where game_id = ${gameId} and status in ('queued', 'on_block')
      returning id
    `);
    await tx.execute(sql`
      update auction_items set listed_price = null
      where game_id = ${gameId} and listed_price is not null
    `);
    return { unsold: unsold.length };
  });
  await withIdempotency(tx, `phase:${eventId}:closed:awards`, null, async () => {
    await computeAndStoreAwards(tx, eventId);
    return { done: true };
  });
}
