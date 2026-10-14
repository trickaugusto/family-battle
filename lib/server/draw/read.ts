import "server-only";

import { sql } from "drizzle-orm";

import { withTx } from "../db";

export interface MyDessert {
  id: string;
  name: string;
  recipeUrl: string | null;
  recipeText: string | null;
}

export interface MyIngredient {
  id: string;
  name: string;
}

export interface MyDraw {
  dessert: MyDessert | null;
  ingredient: MyIngredient | null;
  rerollUsed: boolean;
}

type DessertRow = { id: string; name: string; recipe_url: string | null; recipe_text: string | null };
type IngredientRow = { id: string; name: string };

/**
 * Sorteio da própria pessoa, lido pela conexão de servidor (draws/desserts/
 * ingredients não têm policy de select). Resolve o participante pelo aparelho
 * e devolve só o que é dele. Null se o aparelho não estiver vinculado.
 */
export function loadMyDraw(authUid: string): Promise<MyDraw | null> {
  return withTx(async (tx): Promise<MyDraw | null> => {
    const bound = await tx.execute<{ participant_id: string | null }>(sql`
      select participant_id from devices where auth_uid = ${authUid}
    `);
    const participantId = bound[0]?.participant_id;
    if (!participantId) return null;

    const dessert = await tx.execute<DessertRow>(sql`
      select d.id, d.name, d.recipe_url, d.recipe_text
      from draws dr join desserts d on d.id = dr.dessert_id
      where dr.participant_id = ${participantId} and dr.kind = 'dessert' and dr.discarded_at is null
    `);
    const ingredient = await tx.execute<IngredientRow>(sql`
      select i.id, i.name
      from draws dr join ingredients i on i.id = dr.ingredient_id
      where dr.participant_id = ${participantId} and dr.kind = 'ingredient' and dr.discarded_at is null
    `);
    const reroll = await tx.execute<{ n: number }>(sql`
      select count(*)::int as n from draws
      where participant_id = ${participantId} and is_reroll = true
    `);

    const d = dessert[0];
    const i = ingredient[0];
    return {
      dessert: d
        ? { id: d.id, name: d.name, recipeUrl: d.recipe_url, recipeText: d.recipe_text }
        : null,
      ingredient: i ? { id: i.id, name: i.name } : null,
      rerollUsed: (reroll[0]?.n ?? 0) > 0,
    };
  });
}
