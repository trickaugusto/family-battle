import "server-only";

import { sql } from "drizzle-orm";

import { db } from "../db";
import { signMediaUrls } from "../media/sign";

export interface CheckinDish {
  dishId: string;
  cookName: string;
  dessertName: string;
  checkin: string;
  /** Número da degustação (sai ao começar a degustação); null antes. */
  tastingNumber: number | null;
  /** Foto da sobremesa (URL assinada), se o cozinheiro subiu. */
  photoUrl: string | null;
  /** Ingrediente secreto (só o organizador vê esta leitura). */
  ingredientName: string;
}

/**
 * Lista de pratos pro check-in do organizador. Usa a conexão de service (não
 * RLS): `dishes` só é legível por RLS a partir de `tasting`, e o check-in
 * acontece antes disso. Resolve o evento pelo próprio admin e devolve vazio se
 * o aparelho não for de um admin — nenhum participante comum chega aqui porque
 * a tela é só do painel.
 */
export async function readCheckinDishes(adminAuthUid: string): Promise<CheckinDish[]> {
  const rows = await db.execute<{
    dish_id: string;
    cook_name: string;
    dessert_name: string;
    checkin: string;
    tasting_number: number | null;
    photo_path: string | null;
    ingredient_name: string;
  }>(sql`
    with admin_event as (
      select p.event_id
      from devices d
      join participants p on p.id = d.participant_id
      where d.auth_uid = ${adminAuthUid} and p.role = 'admin'
    ),
    battle as (
      select g.id from games g
      join admin_event ae on ae.event_id = g.event_id
      where g.type = 'battle'
    )
    select d.id as dish_id, m.name as cook_name, de.name as dessert_name, d.checkin, d.tasting_number, d.photo_path,
           i.name as ingredient_name
    from dishes d
    join battle b on b.id = d.game_id
    join dish_secrets ds on ds.dish_id = d.id
    join participants p on p.id = ds.cook_id
    join members m on m.id = p.member_id
    join desserts de on de.id = ds.dessert_id
    join ingredients i on i.id = ds.ingredient_id
    order by m.name
  `);
  const urls = await signMediaUrls(rows.map((r) => r.photo_path));
  return rows.map((r) => ({
    dishId: r.dish_id,
    cookName: r.cook_name,
    dessertName: r.dessert_name,
    checkin: r.checkin,
    tastingNumber: r.tasting_number,
    photoUrl: r.photo_path ? urls.get(r.photo_path) ?? null : null,
    ingredientName: r.ingredient_name,
  }));
}
