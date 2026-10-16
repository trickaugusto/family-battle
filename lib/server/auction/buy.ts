import "server-only";

import { sql } from "drizzle-orm";

import { resaleCredits, validatePurchase, walletLockOrder } from "../../game/resale";
import { withTx, type Tx } from "../db";
import { withIdempotency } from "../idempotency";
import { applyCoins } from "../ledger";
import { boundPerson } from "./game";

export type BuyResult =
  | { ok: true; balance: number }
  | { ok: false; reason: "price_changed"; price: number }
  | { ok: false; reason: "forbidden" | "not_found" | "wrong_phase" | "not_listed" | "own_item" | "insufficient_balance" };

export interface BuyInput {
  authUid: string;
  itemId: string;
  expectedPrice: number;
  idempotencyKey: string;
}

/** Trava as duas carteiras sempre na mesma ordem (por id) e devolve os saldos. */
async function lockWallets(tx: Tx, a: string, b: string): Promise<Map<string, number>> {
  const balances = new Map<string, number>();
  for (const id of walletLockOrder(a, b)) {
    const rows = await tx.execute<{ balance: number }>(sql`
      select balance from wallets where participant_id = ${id} for update
    `);
    balances.set(id, rows[0]?.balance ?? 0);
  }
  return balances;
}

/**
 * Compra na vitrine: quem confirmar primeiro leva. Trava o presente e as duas
 * carteiras (ordem por id), valida (`validatePurchase`: anunciado, não é
 * meu, preço igual ao que vi, saldo) e move as moedas do comprador pro
 * vendedor (`resale_buy`/`resale_sell`). O presente muda de dono e sai da
 * vitrine. Quem perde a corrida recebe `not_listed` e nada é gravado.
 */
export function buyListing(input: BuyInput): Promise<BuyResult> {
  return withTx(async (tx): Promise<BuyResult> => {
    const me = await boundPerson(tx, input.authUid);
    if (!me) return { ok: false, reason: "forbidden" };

    return withIdempotency(tx, input.idempotencyKey, me.participantId, async (): Promise<BuyResult> => {
      const rows = await tx.execute<{ owner_id: string | null; listed_price: number | null }>(sql`
        select owner_id, listed_price from auction_items
        where id = ${input.itemId} and game_id = ${me.gameId} and status = 'sold'
        for update
      `);
      const item = rows[0];
      if (!item || !item.owner_id) return { ok: false, reason: "not_found" };
      const sellerId = item.owner_id;

      const balances = await lockWallets(tx, me.participantId, sellerId);
      const error = validatePurchase({
        buyerId: me.participantId,
        ownerId: sellerId,
        listedPrice: item.listed_price,
        expectedPrice: input.expectedPrice,
        buyerBalance: balances.get(me.participantId) ?? 0,
        phase: me.phase,
      });
      if (error === "price_changed") return { ok: false, reason: error, price: item.listed_price! };
      if (error) return { ok: false, reason: error };

      const price = item.listed_price!;
      const resale = await tx.execute<{ id: string }>(sql`
        insert into resales (item_id, seller_id, buyer_id, price, idempotency_key)
        values (${input.itemId}, ${sellerId}, ${me.participantId}, ${price}, ${input.idempotencyKey})
        returning id
      `);
      const refId = resale[0]!.id;
      let balance = 0;
      for (const c of resaleCredits({ buyerId: me.participantId, sellerId, price })) {
        const after = await applyCoins(tx, { ...c, refType: "resale", refId });
        if (c.participantId === me.participantId) balance = after.balance;
      }
      await tx.execute(sql`
        update auction_items set owner_id = ${me.participantId}, listed_price = null where id = ${input.itemId}
      `);
      return { ok: true, balance };
    });
  });
}
