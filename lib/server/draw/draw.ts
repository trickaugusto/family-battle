import "server-only";

import { sql } from "drizzle-orm";

import { canReroll, drawFrom, planReroll } from "../../game/draw";
import { createRng } from "../../game/rng";
import { withTx, type Tx } from "../db";
import { newSeed } from "./seed";

export type DrawKind = "dessert" | "ingredient";

export type DrawResult =
  | { ok: true; itemId: string; name: string }
  | { ok: false; reason: "forbidden" | "not_cook" | "not_open" | "already_drawn" | "pool_empty" };

export type RerollResult =
  | DrawResult
  | { ok: false; reason: "no_reroll_left" | "no_alternative" };

type Bound = { participant_id: string; role: string; phase: string; battle_id: string | null };

/** Resolve o participante e o jogo battle pelo aparelho. */
async function resolve(tx: Tx, authUid: string): Promise<Bound | null> {
  const rows = await tx.execute<Bound>(sql`
    select p.id as participant_id, p.role, e.phase,
           (select g.id from games g where g.event_id = e.id and g.type = 'battle') as battle_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    where d.auth_uid = ${authUid}
    for update of p
  `);
  return rows[0] ?? null;
}

/** Itens `available` do pool, travados com FOR UPDATE pra serializar sorteios. */
async function lockAvailable(tx: Tx, kind: DrawKind, battleId: string): Promise<string[]> {
  const rows =
    kind === "dessert"
      ? await tx.execute<{ id: string }>(sql`
          select id from desserts where game_id = ${battleId} and status = 'available' for update
        `)
      : await tx.execute<{ id: string }>(sql`
          select id from ingredients where game_id = ${battleId} and status = 'available' for update
        `);
  return rows.map((r) => r.id);
}

async function nameOf(tx: Tx, kind: DrawKind, id: string): Promise<string> {
  const rows =
    kind === "dessert"
      ? await tx.execute<{ name: string }>(sql`select name from desserts where id = ${id}`)
      : await tx.execute<{ name: string }>(sql`select name from ingredients where id = ${id}`);
  return rows[0]!.name;
}

async function markDrawn(tx: Tx, kind: DrawKind, id: string): Promise<void> {
  if (kind === "dessert") {
    await tx.execute(sql`update desserts set status = 'drawn' where id = ${id}`);
  } else {
    await tx.execute(sql`update ingredients set status = 'drawn' where id = ${id}`);
  }
}

async function markAvailable(tx: Tx, kind: DrawKind, id: string): Promise<void> {
  if (kind === "dessert") {
    await tx.execute(sql`update desserts set status = 'available' where id = ${id}`);
  } else {
    await tx.execute(sql`update ingredients set status = 'available' where id = ${id}`);
  }
}

async function insertDraw(
  tx: Tx,
  participantId: string,
  kind: DrawKind,
  itemId: string,
  seed: number,
  isReroll: boolean,
): Promise<void> {
  const dessertId = kind === "dessert" ? itemId : null;
  const ingredientId = kind === "ingredient" ? itemId : null;
  await tx.execute(sql`
    insert into draws (participant_id, kind, dessert_id, ingredient_id, is_reroll, seed)
    values (${participantId}, ${kind}, ${dessertId}, ${ingredientId}, ${isReroll}, ${seed})
  `);
}

/** Sorteio ativo (não descartado) do tipo, ou null. */
async function activeDraw(
  tx: Tx,
  participantId: string,
  kind: DrawKind,
): Promise<{ itemId: string } | null> {
  const col = kind === "dessert" ? "dessert_id" : "ingredient_id";
  const rows = await tx.execute<{ item_id: string }>(sql`
    select ${sql.raw(col)} as item_id from draws
    where participant_id = ${participantId} and kind = ${kind} and discarded_at is null
  `);
  return rows[0] ? { itemId: rows[0].item_id } : null;
}

/** O cozinheiro sorteia um item do pool (uma vez por tipo). */
export function drawItem(input: {
  authUid: string;
  kind: DrawKind;
  nowMs: number;
}): Promise<DrawResult> {
  return withTx(async (tx): Promise<DrawResult> => {
    const b = await resolve(tx, input.authUid);
    if (!b || !b.battle_id) return { ok: false, reason: "forbidden" };
    if (b.role !== "cook") return { ok: false, reason: "not_cook" };
    if (b.phase !== "draw_open") return { ok: false, reason: "not_open" };
    if (await activeDraw(tx, b.participant_id, input.kind)) {
      return { ok: false, reason: "already_drawn" };
    }

    const available = await lockAvailable(tx, input.kind, b.battle_id);
    if (available.length === 0) return { ok: false, reason: "pool_empty" };

    const seed = newSeed();
    const itemId = drawFrom(available, createRng(seed));
    await markDrawn(tx, input.kind, itemId);
    await insertDraw(tx, b.participant_id, input.kind, itemId, seed, false);
    return { ok: true, itemId, name: await nameOf(tx, input.kind, itemId) };
  });
}

/** O cozinheiro usa o único re-roll (na sobremesa ou no ingrediente). */
export function rerollItem(input: {
  authUid: string;
  kind: DrawKind;
  nowMs: number;
}): Promise<RerollResult> {
  return withTx(async (tx): Promise<RerollResult> => {
    const b = await resolve(tx, input.authUid);
    if (!b || !b.battle_id) return { ok: false, reason: "forbidden" };
    if (b.role !== "cook") return { ok: false, reason: "not_cook" };
    if (b.phase !== "draw_open") return { ok: false, reason: "not_open" };

    const current = await activeDraw(tx, b.participant_id, input.kind);
    if (!current) return { ok: false, reason: "already_drawn" };

    const draws = await tx.execute<{ is_reroll: boolean }>(sql`
      select is_reroll from draws where participant_id = ${b.participant_id} and discarded_at is null
    `);
    if (!canReroll(draws.map((d) => ({ isReroll: d.is_reroll })))) {
      return { ok: false, reason: "no_reroll_left" };
    }

    // Trava os disponíveis e escolhe o novo item ANTES de mexer no atual:
    // se não houver alternativa, nada é gravado e o sorteio atual se mantém.
    const available = await lockAvailable(tx, input.kind, b.battle_id);
    const seed = newSeed();
    let chosen: string;
    try {
      chosen = planReroll(current.itemId, available, createRng(seed));
    } catch {
      return { ok: false, reason: "no_alternative" };
    }

    // Só agora efetiva: descarta o atual (volta pro pool) e grava o novo.
    await markAvailable(tx, input.kind, current.itemId);
    await tx.execute(sql`
      update draws set discarded_at = now()
      where participant_id = ${b.participant_id} and kind = ${input.kind} and discarded_at is null
    `);
    await markDrawn(tx, input.kind, chosen);
    await insertDraw(tx, b.participant_id, input.kind, chosen, seed, true);
    return { ok: true, itemId: chosen, name: await nameOf(tx, input.kind, chosen) };
  });
}
