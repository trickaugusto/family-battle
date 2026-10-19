import { queryTestDb } from "../../db/helpers";
import type { AuctionEnv } from "../auction/fixtures";

/**
 * Batalha mínima pros troféus: pratos confirmados com segredo e a posição
 * certa do palpite sempre na opção 1 (assim "acertou" = `guess 1`).
 */

export async function addDish(env: AuctionEnv, cookId: string, number: number): Promise<string> {
  const [dessert] = await queryTestDb<{ id: string }>(
    `insert into desserts (game_id, name) values ('${env.battleId}', 'Doce ${number}') returning id`,
  );
  const [ing] = await queryTestDb<{ id: string }>(
    `insert into ingredients (game_id, name) values ('${env.battleId}', 'Ing ${number}') returning id`,
  );
  const [dish] = await queryTestDb<{ id: string }>(
    `insert into dishes (game_id, checkin, tasting_number) values ('${env.battleId}', 'confirmed', ${number}) returning id`,
  );
  await queryTestDb(
    `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id)
     values ('${dish!.id}', '${cookId}', '${dessert!.id}', '${ing!.id}')`,
  );
  for (let pos = 1; pos <= 4; pos++) {
    const name = pos === 1 ? `Ing ${number}` : `Outro ${number}-${pos}`;
    await queryTestDb(
      `insert into dish_guess_options (dish_id, position, ingredient_name) values ('${dish!.id}', ${pos}, '${name}')`,
    );
  }
  return dish!.id;
}

/** Nota de um votante; `hit` decide se o palpite do ingrediente acertou. */
export async function rate(env: AuctionEnv, voterId: string, dishId: string, score: number, hit: boolean): Promise<void> {
  await queryTestDb(
    `insert into ratings (game_id, voter_id, dish_id, tasty, looks, creative, faithful, ingredient_guess)
     values ('${env.battleId}', '${voterId}', '${dishId}', ${score}, ${score}, ${score}, ${score}, ${hit ? 1 : 2})`,
  );
}

/** Mercado da classificatória já liquidado, pra receber bilhetes. */
export async function settledMarket(env: AuctionEnv, dishId: string): Promise<{ marketId: string; optionId: string }> {
  const [market] = await queryTestDb<{ id: string }>(
    `insert into markets (game_id, stage, kind, settled_at) values ('${env.battleId}', 'qualif', 'leader', now()) returning id`,
  );
  const [opt] = await queryTestDb<{ id: string }>(
    `insert into market_options (market_id, dish_id) values ('${market!.id}', '${dishId}') returning id`,
  );
  return { marketId: market!.id, optionId: opt!.id };
}

export async function bet(
  market: { marketId: string; optionId: string },
  participantId: string,
  stake: number,
  payout: number,
): Promise<void> {
  await queryTestDb(
    `insert into bets (market_id, option_id, participant_id, stake, locked_odd, payout)
     values ('${market.marketId}', '${market.optionId}', '${participantId}', ${stake}, 2.0, ${payout})`,
  );
}

export type AwardRowDb = {
  kind: string;
  winner_id: string | null;
  sponsor_id: string | null;
  prize_text: string | null;
  tiebreak_seed: string | null;
};

export async function awardRows(env: AuctionEnv): Promise<Map<string, AwardRowDb>> {
  const rows = await queryTestDb<AwardRowDb>(
    `select kind, winner_id, sponsor_id, prize_text, tiebreak_seed::text from awards where game_id = '${env.battleId}'`,
  );
  return new Map(rows.map((r) => [r.kind, r]));
}
