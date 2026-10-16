import "server-only";

import { sql } from "drizzle-orm";

import { db } from "../db";

export interface CookDraw {
  participantId: string;
  name: string;
  dessert: string | null;
  ingredient: string | null;
  complete: boolean;
}

export interface DrawProgress {
  cooks: CookDraw[];
  total: number;
  done: number;
}

/**
 * Andamento do sorteio pro painel do organizador: cada cozinheiro ativo, o que
 * já sorteou (sobremesa/ingrediente) e quantos faltam. Usa a conexão de service
 * (draws/desserts/ingredients não têm policy de select). Resolve o evento pelo
 * próprio admin; null se o aparelho não for admin.
 */
export async function readDrawProgress(adminAuthUid: string): Promise<DrawProgress | null> {
  const rows = await db.execute<{
    participant_id: string;
    name: string;
    dessert: string | null;
    ingredient: string | null;
  }>(sql`
    with admin_event as (
      select p.event_id
      from devices d
      join participants p on p.id = d.participant_id
      where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
    )
    select
      p.id as participant_id,
      m.name,
      (select de.name from draws dr join desserts de on de.id = dr.dessert_id
         where dr.participant_id = p.id and dr.kind = 'dessert' and dr.discarded_at is null) as dessert,
      (select i.name from draws dr join ingredients i on i.id = dr.ingredient_id
         where dr.participant_id = p.id and dr.kind = 'ingredient' and dr.discarded_at is null) as ingredient
    from participants p
    join members m on m.id = p.member_id
    where p.event_id = (select event_id from admin_event)
      and p.role = 'cook' and p.cook_status = 'active'
    order by m.name
  `);

  if (rows.length === 0) {
    // Pode ser admin sem cozinheiros, ou aparelho não-admin. Distingue pelo evento.
    const isAdmin = await db.execute<{ ok: boolean }>(sql`
      select exists (
        select 1 from devices d join participants p on p.id = d.participant_id
        where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
      ) as ok
    `);
    if (!isAdmin[0]?.ok) return null;
  }

  const cooks: CookDraw[] = rows.map((r) => ({
    participantId: r.participant_id,
    name: r.name,
    dessert: r.dessert,
    ingredient: r.ingredient,
    complete: r.dessert !== null && r.ingredient !== null,
  }));
  return { cooks, total: cooks.length, done: cooks.filter((c) => c.complete).length };
}
