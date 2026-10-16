import "server-only";

import { sql } from "drizzle-orm";

import { withTx } from "../db";
import { boundPerson } from "./game";

export type RegisterResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "not_owner" | "not_sold" | "wrong_phase" | "listed" };

const clean = (raw: string): string => raw.trim().replace(/\s+/g, " ");

/**
 * "O que era?": o dono atual registra o que tinha no presente (só nome; a
 * foto ficou pra depois). Vale durante o leilão e no encerramento. Não muda
 * enquanto o presente está anunciado, porque quem vê a vitrine viu o nome.
 */
export function registerGift(input: { authUid: string; itemId: string; name: string }): Promise<RegisterResult> {
  return withTx(async (tx): Promise<RegisterResult> => {
    const me = await boundPerson(tx, input.authUid);
    if (!me) return { ok: false, reason: "forbidden" };
    const name = clean(input.name);
    if (name.length === 0) return { ok: false, reason: "not_found" };

    const rows = await tx.execute<{ status: string; owner_id: string | null; listed_price: number | null }>(sql`
      select status, owner_id, listed_price from auction_items
      where id = ${input.itemId} and game_id = ${me.gameId}
      for update
    `);
    const item = rows[0];
    if (!item) return { ok: false, reason: "not_found" };
    if (me.phase !== "auction" && me.phase !== "closed") return { ok: false, reason: "wrong_phase" };
    if (item.status !== "sold") return { ok: false, reason: "not_sold" };
    if (item.owner_id !== me.participantId) return { ok: false, reason: "not_owner" };
    if (item.listed_price !== null) return { ok: false, reason: "listed" };

    await tx.execute(sql`
      update auction_items set opened_name = ${name}, opened_at = coalesce(opened_at, now())
      where id = ${input.itemId}
    `);
    return { ok: true };
  });
}
