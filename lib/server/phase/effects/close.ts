import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../../db";
import { withIdempotency } from "../../idempotency";
import { auctionGameId } from "./context";

/**
 * Entrada em `closed`: o leilão encerra (o que sobrou na fila vira `unsold`)
 * e a vitrine fecha (todo anúncio sai). Idempotente por fase.
 * Os troféus (`awards.ts`) entram aqui no Plano 7.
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
}
