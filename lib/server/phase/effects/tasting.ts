import "server-only";

import { randomInt } from "node:crypto";
import { sql } from "drizzle-orm";

import { transitionCredits, type TransitionContext } from "../../../game/bonuses";
import { createRng } from "../../../game/rng";
import { assignTastingNumbers, guessOptions } from "../../../game/tasting";
import { withIdempotency } from "../../idempotency";
import { applyCoins } from "../../ledger";
import type { Tx } from "../../db";
import { loadEventContext } from "./context";

interface ConfirmedDish {
  dishId: string;
  cookId: string;
  dessertName: string;
  ingredientName: string;
}

/** Prato sem check-in sai da batalha: `absent` e o cozinheiro vira `withdrawn`. */
async function markAbsent(tx: Tx, eventId: string, battleId: string): Promise<void> {
  await tx.execute(sql`
    update participants p set cook_status = 'withdrawn'
    from dishes d
    join dish_secrets ds on ds.dish_id = d.id
    where d.game_id = ${battleId} and d.checkin = 'pending' and ds.cook_id = p.id
      and p.event_id = ${eventId}
  `);
  await tx.execute(sql`
    update dishes set checkin = 'absent' where game_id = ${battleId} and checkin = 'pending'
  `);
}

/** Pratos confirmados com o nome da sobremesa e do ingrediente sorteados. */
async function loadConfirmed(tx: Tx, battleId: string): Promise<ConfirmedDish[]> {
  const rows = await tx.execute<{
    dish_id: string;
    cook_id: string;
    dessert_name: string;
    ingredient_name: string;
  }>(sql`
    select d.id as dish_id, ds.cook_id, de.name as dessert_name, i.name as ingredient_name
    from dishes d
    join dish_secrets ds on ds.dish_id = d.id
    join desserts de on de.id = ds.dessert_id
    join ingredients i on i.id = ds.ingredient_id
    where d.game_id = ${battleId} and d.checkin = 'confirmed'
  `);
  return rows.map((r) => ({
    dishId: r.dish_id,
    cookId: r.cook_id,
    dessertName: r.dessert_name,
    ingredientName: r.ingredient_name,
  }));
}

/**
 * Numeração da degustação (ação própria, ainda no check-in): tira os pratos
 * ausentes da batalha, sorteia os números e as opções do palpite (semente
 * única em `games.tasting_seed`, numeração antes das opções — ordem fixa) e
 * copia o nome da sobremesa. Nada disso é legível pelos participantes antes
 * de `tasting` (RLS), então o organizador numera na cozinha às cegas pra todos.
 */
export async function applyNumbering(tx: Tx, eventId: string): Promise<void> {
  const { battleId } = await loadEventContext(tx, eventId);
  await markAbsent(tx, eventId, battleId);

  const confirmed = await loadConfirmed(tx, battleId);
  const seed = randomInt(0, 2 ** 32);
  await tx.execute(sql`update games set tasting_seed = ${seed} where id = ${battleId}`);
  const rng = createRng(seed);

  // Numeração primeiro (consome o rng), depois as opções de cada prato.
  const numbers = new Map(
    assignTastingNumbers(
      confirmed.map((d) => d.dishId),
      rng,
    ).map((n) => [n.dishId, n.tastingNumber]),
  );
  // Opções erradas saem de TODOS os ingredientes do jogo (B7), não só dos
  // sorteados pelos pratos confirmados.
  const allIngredients = (
    await tx.execute<{ name: string }>(sql`select name from ingredients where game_id = ${battleId}`)
  ).map((r) => r.name);

  for (const dish of [...confirmed].sort((a, b) => (a.dishId < b.dishId ? -1 : 1))) {
    await tx.execute(sql`
      update dishes set tasting_number = ${numbers.get(dish.dishId)!}, dessert_name = ${dish.dessertName}
      where id = ${dish.dishId}
    `);
    const guess = guessOptions(dish.ingredientName, allIngredients, rng);
    for (let i = 0; i < guess.options.length; i += 1) {
      await tx.execute(sql`
        insert into dish_guess_options (dish_id, position, ingredient_name)
        values (${dish.dishId}, ${i + 1}, ${guess.options[i]})
      `);
    }
  }

}

/**
 * Entrada em `tasting`: abre as notas e credita +50 por prato confirmado. A
 * numeração já foi sorteada (o avanço exige isso).
 */
export async function applyTasting(tx: Tx, eventId: string): Promise<void> {
  const { battleId, config } = await loadEventContext(tx, eventId);
  const confirmed = await loadConfirmed(tx, battleId);
  const ctx: TransitionContext = {
    participants: [],
    confirmedCookIds: confirmed.map((d) => d.cookId),
  };
  await withIdempotency(tx, `phase:${eventId}:tasting`, null, async () => {
    for (const c of transitionCredits("tasting", ctx, config)) {
      await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
    }
    return { confirmed: confirmed.length };
  });
}
