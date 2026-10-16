import "server-only";

import { sql } from "drizzle-orm";

import { checkTransition, nextPhase } from "../../game/phases";
import type { Phase } from "../../game/types";
import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";
import { loadSnapshot } from "./snapshot";
import { applyCheckin } from "./effects/checkin";
import { applyTasting } from "./effects/tasting";
import { applyOpenWindow } from "./effects/open-window";
import { applyQualifReveal } from "./effects/qualif-reveal";
import { applyGrandReveal } from "./effects/grand-reveal";
import { applyAuctionStart } from "./effects/auction-start";
import { applyClose } from "./effects/close";

export type AdvanceResult =
  | { ok: true; phase: Phase }
  | { ok: false; reason: "forbidden" | "invalid_transition" }
  // `blocking` impede sempre; `needs_confirm` são avisos que passam com confirm.
  | { ok: false; reason: "blocked"; kind: "blocking" | "needs_confirm"; messages: string[] };

/** Fases que o servidor sabe avançar (o fluxo inteiro, até `closed`). */
const ALLOWED: readonly Phase[] = [
  "draw_open",
  "draw_closed",
  "checkin",
  "tasting",
  "qualif_betting",
  "qualif_revealed",
  "final_voting",
  "final_betting",
  "grand_reveal",
  "auction",
  "closed",
];

/** Cozinheiro não pago vira "só come e vota" (D6). */
async function applyDrawOpen(tx: Tx, eventId: string): Promise<void> {
  await tx.execute(sql`
    update participants set role = 'guest', cook_status = null
    where event_id = ${eventId} and role = 'cook' and paid = false
  `);
}

/** Cria um prato + segredo por cozinheiro ativo, a partir do sorteio ativo. */
async function applyDrawClosed(tx: Tx, eventId: string): Promise<void> {
  const battle = await tx.execute<{ id: string }>(sql`
    select id from games where event_id = ${eventId} and type = 'battle'
  `);
  const battleId = battle[0]!.id;

  const cooks = await tx.execute<{ cook_id: string; dessert_id: string; ingredient_id: string }>(sql`
    select p.id as cook_id, dd.dessert_id, di.ingredient_id
    from participants p
    join draws dd on dd.participant_id = p.id and dd.kind = 'dessert' and dd.discarded_at is null
    join draws di on di.participant_id = p.id and di.kind = 'ingredient' and di.discarded_at is null
    where p.event_id = ${eventId} and p.role = 'cook' and p.cook_status = 'active'
  `);

  for (const cook of cooks) {
    const dish = await tx.execute<{ id: string }>(sql`
      insert into dishes (game_id) values (${battleId}) returning id
    `);
    await tx.execute(sql`
      insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
      values (${dish[0]!.id}, ${cook.cook_id}, ${cook.dessert_id}, ${cook.ingredient_id})
    `);
  }
}

async function applyEffects(tx: Tx, eventId: string, to: Phase, nowMs: number): Promise<void> {
  if (to === "draw_open") await applyDrawOpen(tx, eventId);
  else if (to === "draw_closed") await applyDrawClosed(tx, eventId);
  else if (to === "checkin") await applyCheckin(tx, eventId);
  else if (to === "tasting") await applyTasting(tx, eventId);
  else if (to === "qualif_betting") await applyOpenWindow(tx, eventId, "qualif", nowMs);
  else if (to === "qualif_revealed") await applyQualifReveal(tx, eventId);
  else if (to === "final_betting") await applyOpenWindow(tx, eventId, "final", nowMs);
  else if (to === "grand_reveal") await applyGrandReveal(tx, eventId);
  else if (to === "auction") await applyAuctionStart(tx, eventId);
  else if (to === "closed") await applyClose(tx, eventId);
  // final_voting: só abre o voto da final; nenhum efeito além da mudança de fase.
  // Zera o sub-passo de suspense: cada revelação começa do 0.
  await tx.execute(sql`update events set phase = ${to}, reveal_step = 0 where id = ${eventId}`);
}

/**
 * O organizador avança a fase no pré-evento (setup→draw_open→draw_closed),
 * com as pré-condições de `phases.ts` e os efeitos na mesma transação.
 * `blocking` impede sempre; `warnings` só passam com `confirm = true`.
 */
export function advancePhase(input: {
  adminAuthUid: string;
  to: Phase;
  confirm: boolean;
  nowMs: number;
}): Promise<AdvanceResult> {
  return withTx(async (tx): Promise<AdvanceResult> => {
    const eventId = await adminEventId(tx, input.adminAuthUid);
    if (!eventId) return { ok: false, reason: "forbidden" };

    const snapshot = await loadSnapshot(tx, eventId, input.nowMs);
    if (!ALLOWED.includes(input.to) || nextPhase(snapshot.phase) !== input.to) {
      return { ok: false, reason: "invalid_transition" };
    }

    const check = checkTransition(snapshot, input.to);
    if (check.blocking.length > 0) {
      return { ok: false, reason: "blocked", kind: "blocking", messages: check.blocking };
    }
    if (check.warnings.length > 0 && !input.confirm) {
      return { ok: false, reason: "blocked", kind: "needs_confirm", messages: check.warnings };
    }

    await applyEffects(tx, eventId, input.to, input.nowMs);
    return { ok: true, phase: input.to };
  });
}
