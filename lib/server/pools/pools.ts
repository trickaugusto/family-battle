import "server-only";

import { sql } from "drizzle-orm";

import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";

export type PoolAddResult =
  | { ok: true; id: string }
  | { ok: false; reason: "forbidden" | "invalid" | "not_setup" };

export type PoolRemoveResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "not_found" | "already_drawn" | "not_setup" };

type EventRow = { phase: string; battle_id: string | null };

/** Evento do admin + jogo battle, só se a fase ainda for setup. */
async function adminBattle(
  tx: Tx,
  adminAuthUid: string,
): Promise<{ ok: true; battleId: string } | { ok: false; reason: "forbidden" | "not_setup" }> {
  const eventId = await adminEventId(tx, adminAuthUid);
  if (!eventId) return { ok: false, reason: "forbidden" };
  const rows = await tx.execute<EventRow>(sql`
    select e.phase,
           (select g.id from games g where g.event_id = e.id and g.type = 'battle') as battle_id
    from events e where e.id = ${eventId}
  `);
  const row = rows[0];
  if (!row || !row.battle_id) return { ok: false, reason: "forbidden" };
  if (row.phase !== "setup") return { ok: false, reason: "not_setup" };
  return { ok: true, battleId: row.battle_id };
}

function clean(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  return name.length === 0 ? null : name;
}

/** Cadastra uma sobremesa no pool (nome + receita opcional por link ou texto). */
export function addDessert(input: {
  adminAuthUid: string;
  name: string;
  recipeUrl?: string;
  recipeText?: string;
}): Promise<PoolAddResult> {
  return withTx(async (tx): Promise<PoolAddResult> => {
    const battle = await adminBattle(tx, input.adminAuthUid);
    if (!battle.ok) return battle;
    const name = clean(input.name);
    if (name === null) return { ok: false, reason: "invalid" };

    const rows = await tx.execute<{ id: string }>(sql`
      insert into desserts (game_id, name, recipe_url, recipe_text)
      values (${battle.battleId}, ${name}, ${input.recipeUrl ?? null}, ${input.recipeText ?? null})
      returning id
    `);
    return { ok: true, id: rows[0]!.id };
  });
}

/** Cadastra um ingrediente secreto no pool (só o nome). */
export function addIngredient(input: {
  adminAuthUid: string;
  name: string;
}): Promise<PoolAddResult> {
  return withTx(async (tx): Promise<PoolAddResult> => {
    const battle = await adminBattle(tx, input.adminAuthUid);
    if (!battle.ok) return battle;
    const name = clean(input.name);
    if (name === null) return { ok: false, reason: "invalid" };

    const rows = await tx.execute<{ id: string }>(sql`
      insert into ingredients (game_id, name) values (${battle.battleId}, ${name}) returning id
    `);
    return { ok: true, id: rows[0]!.id };
  });
}

async function removeItem(
  tx: Tx,
  table: "desserts" | "ingredients",
  battleId: string,
  id: string,
): Promise<PoolRemoveResult> {
  const query =
    table === "desserts"
      ? sql`select status from desserts where id = ${id} and game_id = ${battleId} for update`
      : sql`select status from ingredients where id = ${id} and game_id = ${battleId} for update`;
  const rows = await tx.execute<{ status: string }>(query);
  const row = rows[0];
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status !== "available") return { ok: false, reason: "already_drawn" };

  await tx.execute(
    table === "desserts"
      ? sql`delete from desserts where id = ${id}`
      : sql`delete from ingredients where id = ${id}`,
  );
  return { ok: true };
}

/** Remove uma sobremesa `available` do pool (só em setup). */
export function removeDessert(input: {
  adminAuthUid: string;
  id: string;
}): Promise<PoolRemoveResult> {
  return withTx(async (tx): Promise<PoolRemoveResult> => {
    const battle = await adminBattle(tx, input.adminAuthUid);
    if (!battle.ok) return battle;
    return removeItem(tx, "desserts", battle.battleId, input.id);
  });
}

/** Remove um ingrediente `available` do pool (só em setup). */
export function removeIngredient(input: {
  adminAuthUid: string;
  id: string;
}): Promise<PoolRemoveResult> {
  return withTx(async (tx): Promise<PoolRemoveResult> => {
    const battle = await adminBattle(tx, input.adminAuthUid);
    if (!battle.ok) return battle;
    return removeItem(tx, "ingredients", battle.battleId, input.id);
  });
}
