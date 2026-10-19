import "server-only";

import { sql } from "drizzle-orm";

import { passItem } from "../../game/auction";
import { withTx } from "../db";
import { withIdempotency } from "../idempotency";
import { adminAuction } from "./game";
import { currentItem } from "./sale";

export type PassItemResult =
  | { ok: true; status: "queued" | "removed" }
  | { ok: false; reason: "forbidden" | "wrong_phase" | "not_current" };

/**
 * "Sem lance": o presente atual vai pro fim da fila; na 2ª vez sai do leilão
 * (`passItem`). Só vale pro item que está no martelo E com a contagem de
 * passes que o leiloeiro viu: o último presente da fila volta a ser o atual
 * depois de passar, então uma retentativa com chave nova cairia nele de novo
 * e o removeria. Item velho ou passe já aplicado → `not_current`.
 * Grava `passed_at` (relógio da ação) pra animação "SEM LANCE..." nos celulares.
 * Idempotente por `idempotencyKey`.
 */
export function passCurrentItem(input: {
  adminAuthUid: string;
  itemId: string;
  expectedPassCount: number;
  idempotencyKey: string;
  nowMs: number;
}): Promise<PassItemResult> {
  return withTx(async (tx): Promise<PassItemResult> => {
    const auction = await adminAuction(tx, input.adminAuthUid);
    if (!auction.ok) return auction;

    return withIdempotency(tx, input.idempotencyKey, null, async (): Promise<PassItemResult> => {
      if (auction.phase !== "auction") return { ok: false, reason: "wrong_phase" };
      const current = await currentItem(tx, auction.gameId);
      if (!current || current.id !== input.itemId) return { ok: false, reason: "not_current" };

      const rows = await tx.execute<{ pass_count: number; max_pos: number }>(sql`
        select i.pass_count,
               (select coalesce(max(queue_pos), 0)::int from auction_items where game_id = ${auction.gameId}) as max_pos
        from auction_items i where i.id = ${current.id}
      `);
      const row = rows[0]!;
      if (row.pass_count !== input.expectedPassCount) return { ok: false, reason: "not_current" };
      const next = passItem({ passCount: row.pass_count, maxQueuePos: row.max_pos });
      // `queue_pos` é not null: o removido mantém a posição antiga (sai pelo status).
      await tx.execute(sql`
        update auction_items
        set pass_count = ${next.passCount}, status = ${next.status}::auction_status,
            queue_pos = coalesce(${next.queuePos}::int, queue_pos),
            passed_at = to_timestamp(${input.nowMs} / 1000.0)
        where id = ${current.id}
      `);
      return { ok: true, status: next.status };
    });
  });
}
