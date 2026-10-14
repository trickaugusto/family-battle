import "server-only";

import { sql } from "drizzle-orm";

import { withTx } from "../db";
import { adminEventId } from "../identity/admin";

export interface PoolItem {
  id: string;
  name: string;
  status: "available" | "drawn";
}

export interface PoolList {
  desserts: PoolItem[];
  ingredients: PoolItem[];
}

type Row = { id: string; name: string; status: "available" | "drawn" };

const toItem = (r: Row): PoolItem => ({ id: r.id, name: r.name, status: r.status });

/**
 * Lista os pools pro painel do organizador. Lê pela conexão de servidor
 * (desserts/ingredients não têm policy de select), só depois de confirmar que
 * o aparelho é admin do evento. Devolve null se não for admin.
 */
export function loadPools(adminAuthUid: string): Promise<PoolList | null> {
  return withTx(async (tx): Promise<PoolList | null> => {
    const eventId = await adminEventId(tx, adminAuthUid);
    if (!eventId) return null;
    const battle = await tx.execute<{ id: string }>(sql`
      select id from games where event_id = ${eventId} and type = 'battle'
    `);
    const battleId = battle[0]?.id;
    if (!battleId) return { desserts: [], ingredients: [] };

    const desserts = await tx.execute<Row>(sql`
      select id, name, status from desserts where game_id = ${battleId} order by name
    `);
    const ingredients = await tx.execute<Row>(sql`
      select id, name, status from ingredients where game_id = ${battleId} order by name
    `);
    return {
      desserts: desserts.map(toItem),
      ingredients: ingredients.map(toItem),
    };
  });
}
