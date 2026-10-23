import "server-only";

import { sql } from "drizzle-orm";
import type { SupabaseClient } from "@supabase/supabase-js";

import { db } from "../db";
import { signMediaUrls } from "../media/sign";
import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

/**
 * O próprio prato do cozinheiro, resolvido pela conexão de service (não RLS):
 * `dish_secrets` fica escondido do cliente até `grand_reveal`, mas o cozinheiro
 * precisa saber qual prato é o dele pra ele sumir da lista — sem revelar os
 * donos dos outros pratos. Keyed pelo auth_uid do próprio aparelho.
 */
async function ownDishIdFor(authUid: string, gameId: string): Promise<string | null> {
  const rows = await db.execute<{ dish_id: string }>(sql`
    select ds.dish_id
    from devices dev
    join dish_secrets ds on ds.cook_id = dev.participant_id
    join dishes d on d.id = ds.dish_id
    where dev.auth_uid = ${authUid} and d.game_id = ${gameId} and d.checkin = 'confirmed'
  `);
  return rows[0]?.dish_id ?? null;
}

export interface TastingDish {
  dishId: string;
  tastingNumber: number | null;
  dessertName: string | null;
  options: { position: number; name: string }[];
  /** Foto da sobremesa (URL assinada), se o cozinheiro subiu. */
  photoUrl: string | null;
}

export interface MyRating {
  dishId: string;
  tasty: number;
  looks: number;
  creative: number;
  faithful: number;
  ingredientGuess: number;
}

export interface TastingRead {
  dishes: TastingDish[];
  ownDishId: string | null;
  myRatings: MyRating[];
}

type DishRow = { id: string; tasting_number: number | null; dessert_name: string | null; photo_path: string | null };
type OptionRow = { dish_id: string; position: number; ingredient_name: string };
type RatingRow = {
  dish_id: string;
  tasty: number;
  looks: number;
  creative: number;
  faithful: number;
  ingredient_guess: number;
};

/**
 * Dados do questionário pro participante: os pratos confirmados (menos o
 * próprio), com número, nome da sobremesa e as 4 opções do palpite, mais as
 * notas que ele já deu (pra uma recarga não perder nada). `dessertName` e as
 * opções só são legíveis a partir de `tasting` (RLS). O próprio prato é
 * descoberto pelo `dish_secrets` legível ao cozinheiro antes de grand_reveal.
 */
export async function readTasting(
  client: SupabaseClient,
  code: string,
  authUid: string,
): Promise<TastingRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await battleId(client, ev.id);
  if (!gameId) return null;

  const dishes = unwrap<DishRow[]>(
    await client.from("dishes").select("id, tasting_number, dessert_name, photo_path").eq("game_id", gameId).eq("checkin", "confirmed"),
    "dishes",
  );
  const dishIds = (dishes ?? []).map((d) => d.id);

  const options = dishIds.length
    ? unwrap<OptionRow[]>(
        await client.from("dish_guess_options").select("dish_id, position, ingredient_name").in("dish_id", dishIds),
        "dish_guess_options",
      )
    : [];
  const ownDishId = await ownDishIdFor(authUid, gameId);

  const myRatings = unwrap<RatingRow[]>(
    await client.from("ratings").select("dish_id, tasty, looks, creative, faithful, ingredient_guess").eq("game_id", gameId),
    "ratings",
  );

  const urls = await signMediaUrls((dishes ?? []).map((d) => d.photo_path));

  return {
    dishes: (dishes ?? [])
      .filter((d) => d.id !== ownDishId)
      .map((d) => ({
        dishId: d.id,
        tastingNumber: d.tasting_number,
        dessertName: d.dessert_name,
        photoUrl: d.photo_path ? urls.get(d.photo_path) ?? null : null,
        options: (options ?? [])
          .filter((o) => o.dish_id === d.id)
          .sort((a, b) => a.position - b.position)
          .map((o) => ({ position: o.position, name: o.ingredient_name })),
      })),
    ownDishId,
    myRatings: (myRatings ?? []).map((r) => ({
      dishId: r.dish_id,
      tasty: r.tasty,
      looks: r.looks,
      creative: r.creative,
      faithful: r.faithful,
      ingredientGuess: r.ingredient_guess,
    })),
  };
}
