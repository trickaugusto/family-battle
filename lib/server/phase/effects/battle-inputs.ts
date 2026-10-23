import "server-only";

import { sql } from "drizzle-orm";

import type { GuessPosition, QualifDish, RatingInput } from "../../../game/scoring";
import type { Tx } from "../../db";

/**
 * Insumos da batalha lidos do banco, compartilhados pela revelação da
 * classificatória e pelos troféus do encerramento — os dois precisam olhar
 * exatamente para as mesmas notas (só pratos confirmados).
 */

/** Pratos confirmados com a posição certa do palpite (opção que casa com o segredo). */
export async function loadQualifDishes(tx: Tx, battleId: string): Promise<QualifDish[]> {
  const rows = await tx.execute<{ dish_id: string; position: number }>(sql`
    select d.id as dish_id, o.position
    from dishes d
    join dish_secrets ds on ds.dish_id = d.id
    join ingredients i on i.id = ds.ingredient_id
    join dish_guess_options o on o.dish_id = d.id and o.ingredient_name = i.name
    where d.game_id = ${battleId} and d.checkin = 'confirmed'
  `);
  return rows.map((r) => ({ dishId: r.dish_id, correctGuessPosition: r.position as GuessPosition }));
}

/** Notas só dos pratos confirmados (ausentes já saíram). */
export async function loadRatings(tx: Tx, battleId: string): Promise<RatingInput[]> {
  const rows = await tx.execute<{
    voter_id: string;
    dish_id: string;
    tasty: number;
    looks: number;
    creative: number;
    faithful: number;
    ingredient_guess: number;
  }>(sql`
    select r.voter_id, r.dish_id, r.tasty, r.looks, r.creative, r.faithful, r.ingredient_guess
    from ratings r
    join dishes d on d.id = r.dish_id
    where r.game_id = ${battleId} and d.checkin = 'confirmed'
  `);
  return rows.map((r) => ({
    voterId: r.voter_id,
    dishId: r.dish_id,
    tasty: r.tasty,
    looks: r.looks,
    creative: r.creative,
    faithful: r.faithful,
    ingredientGuess: r.ingredient_guess as GuessPosition,
  }));
}
