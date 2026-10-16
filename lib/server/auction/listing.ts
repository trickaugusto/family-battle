import "server-only";

import { sql } from "drizzle-orm";

import { validateListing, type ListingError } from "../../game/resale";
import { withTx } from "../db";
import { boundPerson } from "./game";

export type ListingResult = { ok: true } | { ok: false; reason: "forbidden" | "not_found" | ListingError };

/**
 * Vitrine: o dono anuncia (ou muda o preço) com `price`, ou tira com
 * `price = null`. Anunciar exige o presente registrado e preço ≥ 10
 * (`validateListing`); tirar só exige ser o dono durante o leilão.
 */
export function setListing(input: { authUid: string; itemId: string; price: number | null }): Promise<ListingResult> {
  return withTx(async (tx): Promise<ListingResult> => {
    const me = await boundPerson(tx, input.authUid);
    if (!me) return { ok: false, reason: "forbidden" };

    const rows = await tx.execute<{ owner_id: string | null; opened_name: string | null }>(sql`
      select owner_id, opened_name from auction_items
      where id = ${input.itemId} and game_id = ${me.gameId} and status = 'sold'
      for update
    `);
    const item = rows[0];
    if (!item) return { ok: false, reason: "not_found" };

    if (input.price === null) {
      if (me.phase !== "auction") return { ok: false, reason: "wrong_phase" };
      if (item.owner_id !== me.participantId) return { ok: false, reason: "not_owner" };
    } else {
      const error = validateListing({
        actorId: me.participantId,
        ownerId: item.owner_id ?? "",
        openedName: item.opened_name,
        phase: me.phase,
        price: input.price,
      });
      if (error) return { ok: false, reason: error };
    }

    await tx.execute(sql`update auction_items set listed_price = ${input.price} where id = ${input.itemId}`);
    return { ok: true };
  });
}
