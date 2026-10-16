import "server-only";

import { sql } from "drizzle-orm";

import { saleCredit, validateSale } from "../../game/auction";
import { withTx, type Tx } from "../db";
import { withIdempotency } from "../idempotency";
import { applyCoins } from "../ledger";
import { adminAuction } from "./game";

export interface CurrentItem {
  id: string;
  number: number;
  startBid: number;
}

/** Presente no martelo: o `queued` de menor `queue_pos` (`on_block` não é usado). */
export async function currentItem(tx: Tx, gameId: string): Promise<CurrentItem | null> {
  const rows = await tx.execute<{ id: string; number: number; start_bid: number }>(sql`
    select id, number, start_bid from auction_items
    where game_id = ${gameId} and status = 'queued'
    order by queue_pos, number limit 1
  `);
  const r = rows[0];
  return r ? { id: r.id, number: r.number, startBid: r.start_bid } : null;
}

export type SaleResult =
  | { ok: true; balance: number }
  | {
      ok: false;
      reason: "forbidden" | "wrong_phase" | "not_current" | "unknown_buyer" | "invalid_price" | "below_min_bid";
    }
  | { ok: false; reason: "insufficient_balance"; balance: number };

export interface SellInput {
  adminAuthUid: string;
  itemId: string;
  buyerId: string;
  price: number;
  idempotencyKey: string;
  nowMs: number;
}

/** Saldo travado do comprador, só se ele for participante do evento. */
async function lockBuyerWallet(tx: Tx, eventId: string, buyerId: string): Promise<number | null> {
  const rows = await tx.execute<{ balance: number }>(sql`
    select w.balance from wallets w
    join participants p on p.id = w.participant_id
    where w.participant_id = ${buyerId} and p.event_id = ${eventId}
    for update of w
  `);
  return rows[0]?.balance ?? null;
}

/**
 * "Vendido!": o leiloeiro registra quem levou o presente atual e por quanto.
 * Com o leilão travado (`adminAuction`), confirma que o item ainda é o do
 * martelo, trava a carteira do comprador, valida preço e saldo
 * (`validateSale`) e debita `auction_buy`. Venda definitiva (D13).
 * Idempotente por `idempotencyKey` (duplo toque devolve o mesmo resultado).
 */
export function sellItem(input: SellInput): Promise<SaleResult> {
  return withTx(async (tx): Promise<SaleResult> => {
    const auction = await adminAuction(tx, input.adminAuthUid);
    if (!auction.ok) return auction;

    return withIdempotency(tx, input.idempotencyKey, null, async (): Promise<SaleResult> => {
      if (auction.phase !== "auction") return { ok: false, reason: "wrong_phase" };
      const current = await currentItem(tx, auction.gameId);
      if (!current || current.id !== input.itemId) return { ok: false, reason: "not_current" };

      const balance = await lockBuyerWallet(tx, auction.eventId, input.buyerId);
      if (balance === null) return { ok: false, reason: "unknown_buyer" };

      const error = validateSale({ price: input.price, startBid: current.startBid, buyerBalance: balance });
      if (error === "insufficient_balance") return { ok: false, reason: error, balance };
      if (error) return { ok: false, reason: error };

      const debit = saleCredit(input.buyerId, input.price);
      const after = await applyCoins(tx, { ...debit, refType: "auction_item", refId: current.id });
      await tx.execute(sql`
        update auction_items
        set status = 'sold', buyer_id = ${input.buyerId}, owner_id = ${input.buyerId},
            price = ${input.price}, sold_at = to_timestamp(${input.nowMs} / 1000.0)
        where id = ${current.id}
      `);
      return { ok: true, balance: after.balance };
    });
  });
}
