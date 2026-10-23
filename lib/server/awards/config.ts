import "server-only";

import { sql } from "drizzle-orm";

import type { AwardKind } from "../../game/awards";
import { withTx } from "../db";
import { adminEventId } from "../identity/admin";

export type AwardConfigResult = { ok: true } | { ok: false; reason: "forbidden" | "not_found" };

export interface AwardConfigInput {
  adminAuthUid: string;
  kind: AwardKind;
  sponsorId: string | null;
  prizeText: string | null;
}

/**
 * O organizador escolhe quem banca cada troféu e qual é o prêmio. Grava **só**
 * `sponsor_id` e `prize_text`: vencedor e semente são do cálculo no `closed`
 * (Task 7), e trocar o patrocinador depois do fim não pode mudar quem ganhou.
 * O patrocinador precisa ser do mesmo evento — sem isso um id alheio entraria
 * na TV de outra família.
 */
export function setAwardConfig(input: AwardConfigInput): Promise<AwardConfigResult> {
  return withTx(async (tx) => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const [battle] = await tx.execute<{ id: string }>(sql`
      select id from games where event_id = ${eventId} and type = 'battle'
    `);
    if (!battle) return { ok: false, reason: "not_found" };

    if (input.sponsorId) {
      const [sp] = await tx.execute<{ id: string }>(sql`
        select id from sponsors where id = ${input.sponsorId} and event_id = ${eventId}
      `);
      if (!sp) return { ok: false, reason: "not_found" };
    }

    await tx.execute(sql`
      insert into awards (game_id, kind, sponsor_id, prize_text)
      values (${battle.id}, ${input.kind}, ${input.sponsorId}, ${input.prizeText})
      on conflict (game_id, kind)
      do update set sponsor_id = excluded.sponsor_id, prize_text = excluded.prize_text
    `);
    return { ok: true };
  });
}
