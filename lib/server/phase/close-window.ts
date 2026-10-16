import "server-only";

import { sql } from "drizzle-orm";

import type { Phase } from "../../game/types";
import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";
import { loadEventContext } from "./effects/context";

export type CloseWindowResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "no_window" };

/** Stage da janela conforme a fase atual (só nas fases de aposta). */
function windowStage(phase: Phase): "qualif" | "final" | null {
  if (phase === "qualif_betting") return "qualif";
  if (phase === "final_betting") return "final";
  return null;
}

/**
 * "Fechar agora": grava `closes_at = now()` na janela de apostas da fase atual,
 * pra o organizador liberar a revelação antes do fim do tempo (spec §4). Ação
 * separada do avançar de fase.
 */
export function closeWindowNow(input: { adminAuthUid: string; nowMs: number }): Promise<CloseWindowResult> {
  return withTx(async (tx: Tx): Promise<CloseWindowResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const phaseRow = await tx.execute<{ phase: Phase }>(sql`select phase from events where id = ${eventId}`);
    const stage = windowStage(phaseRow[0]!.phase);
    if (!stage) return { ok: false, reason: "no_window" };

    const { battleId } = await loadEventContext(tx, eventId);
    const closedAt = new Date(input.nowMs).toISOString();
    const updated = await tx.execute(sql`
      update bet_windows set closes_at = ${closedAt}
      where game_id = ${battleId} and stage = ${stage}
      returning id
    `);
    if (updated.length === 0) return { ok: false, reason: "no_window" };
    return { ok: true };
  });
}
