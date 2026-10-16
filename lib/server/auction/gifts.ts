import "server-only";

import { sql } from "drizzle-orm";

import { randomStartBid, randomStartBids, startBidRange, stepStartBid } from "../../game/auction-bids";
import { createRng } from "../../game/rng";
import { withTx, type Tx } from "../db";
import { newSeed } from "../draw/seed";
import { adminAuction, beforeAuction, type AuctionCtx } from "./game";

/** Teto de presentes por evento (o MVP fala em 20 a 30). */
export const MAX_GIFTS = 60;

export type GiftEditResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "wrong_phase" | "not_found" | "limit" | "empty" };

type Fail = Extract<GiftEditResult, { ok: false }>;

/** Roda `fn` com o leilão do admin travado, só em fase aceita por `allowed`. */
function withGifts(
  adminAuthUid: string,
  allowed: (ctx: AuctionCtx) => boolean,
  fn: (ctx: AuctionCtx, tx: Tx) => Promise<GiftEditResult>,
): Promise<GiftEditResult> {
  return withTx(async (tx): Promise<GiftEditResult> => {
    const auction = await adminAuction(tx, adminAuthUid);
    if (!auction.ok) return auction;
    if (!allowed(auction)) return { ok: false, reason: "wrong_phase" } satisfies Fail;
    return fn(auction, tx);
  });
}

const editable = (ctx: AuctionCtx): boolean => beforeAuction(ctx.phase);

/**
 * Novo "Presente nº N" (N = maior + 1) com lance sorteado na faixa (D12).
 * Antes do leilão a posição na fila é provisória (= número; a fila é
 * sorteada na entrada em `auction`). Durante o leilão entra no fim da fila.
 */
export function addGift(input: { adminAuthUid: string }): Promise<GiftEditResult> {
  return withGifts(
    input.adminAuthUid,
    (ctx) => ctx.phase !== "closed",
    async (ctx, tx) => {
      const stats = await tx.execute<{ n: number; max_number: number; max_pos: number }>(sql`
        select count(*)::int as n, coalesce(max(number), 0)::int as max_number,
               coalesce(max(queue_pos), 0)::int as max_pos
        from auction_items where game_id = ${ctx.gameId}
      `);
      const s = stats[0]!;
      if (s.n >= MAX_GIFTS) return { ok: false, reason: "limit" };
      const number = s.max_number + 1;
      const queuePos = editable(ctx) ? number : s.max_pos + 1;
      const bid = randomStartBid(startBidRange(ctx.config), createRng(newSeed()));
      await tx.execute(sql`
        insert into auction_items (game_id, number, queue_pos, start_bid)
        values (${ctx.gameId}, ${number}, ${queuePos}, ${bid})
      `);
      return { ok: true };
    },
  );
}

/** Tira o presente de maior número (só antes do leilão). */
export function removeLastGift(input: { adminAuthUid: string }): Promise<GiftEditResult> {
  return withGifts(input.adminAuthUid, editable, async (ctx, tx) => {
    const removed = await tx.execute<{ id: string }>(sql`
      delete from auction_items
      where id = (select id from auction_items where game_id = ${ctx.gameId} order by number desc limit 1)
      returning id
    `);
    return removed.length > 0 ? { ok: true } : { ok: false, reason: "empty" };
  });
}

/** "Gerar valores aleatoriamente": um lance sorteado por presente. */
export function randomizeStartBids(input: { adminAuthUid: string }): Promise<GiftEditResult> {
  return withGifts(input.adminAuthUid, editable, async (ctx, tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      select id from auction_items where game_id = ${ctx.gameId} order by number
    `);
    if (rows.length === 0) return { ok: false, reason: "empty" };
    const bids = randomStartBids(rows.length, startBidRange(ctx.config), createRng(newSeed()));
    for (const [i, row] of rows.entries()) {
      await tx.execute(sql`update auction_items set start_bid = ${bids[i]!} where id = ${row.id}`);
    }
    return { ok: true };
  });
}

/** Ajuste manual (−/+) de um presente, preso na faixa. */
export function stepGiftStartBid(input: {
  adminAuthUid: string;
  itemId: string;
  delta: 1 | -1;
}): Promise<GiftEditResult> {
  return withGifts(input.adminAuthUid, editable, async (ctx, tx) => {
    const rows = await tx.execute<{ start_bid: number }>(sql`
      select start_bid from auction_items where id = ${input.itemId} and game_id = ${ctx.gameId}
    `);
    const row = rows[0];
    if (!row) return { ok: false, reason: "not_found" };
    const next = stepStartBid(row.start_bid, input.delta, startBidRange(ctx.config));
    await tx.execute(sql`update auction_items set start_bid = ${next} where id = ${input.itemId}`);
    return { ok: true };
  });
}
