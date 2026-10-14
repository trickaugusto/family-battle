import "server-only";

import { sql } from "drizzle-orm";

import { normalizeEventCode } from "../../game/identity";
import { withTx } from "../db";

/** Pool descartável de teste: sobremesas e ingredientes conhecidos. */
const DESSERTS = [
  "Pudim de leite",
  "Torta de limão",
  "Pavlova de frutas vermelhas",
  "Quindim",
  "Banoffee",
  "Mousse de maracujá",
  "Bolo de rolo",
  "Tiramisù",
  "Panna cotta",
  "Brigadeirão",
  "Cheesecake de goiabada",
  "Pé de moleque cremoso",
  "Torta holandesa",
  "Bolo de cenoura com brigadeiro",
  "Sagu de vinho",
] as const;

const INGREDIENTS = [
  "Café",
  "Gengibre",
  "Maracujá",
  "Canela",
  "Hortelã",
  "Pimenta-rosa",
  "Limão-siciliano",
  "Coco queimado",
  "Laranja",
  "Cardamomo",
  "Pistache",
  "Mel",
  "Erva-doce",
  "Castanha-do-pará",
] as const;

export interface SeedPoolsResult {
  code: string;
  desserts: number;
  ingredients: number;
}

/**
 * Enche os pools de sobremesas e ingredientes de um evento com uma lista fixa
 * de teste (idempotente por nome: rodar de novo não duplica). É um atalho de
 * desenvolvimento — some no próximo `db:reset`. Lança se o evento ou o jogo de
 * batalha não existirem.
 */
export function seedPools(rawCode: string): Promise<SeedPoolsResult> {
  const code = normalizeEventCode(rawCode);
  if (!code) return Promise.reject(new Error(`código inválido: ${rawCode}`));

  return withTx(async (tx): Promise<SeedPoolsResult> => {
    const game = await tx.execute<{ id: string }>(sql`
      select g.id
      from games g
      join events e on e.id = g.event_id
      where e.code = ${code} and g.type = 'battle'
    `);
    const gameId = game[0]?.id;
    if (!gameId) throw new Error(`evento ${code} sem jogo de batalha (crie o evento antes)`);

    let desserts = 0;
    for (const name of DESSERTS) {
      const r = await tx.execute<{ id: string }>(sql`
        insert into desserts (game_id, name)
        select ${gameId}, ${name}
        where not exists (
          select 1 from desserts where game_id = ${gameId} and name = ${name}
        )
        returning id
      `);
      desserts += r.length;
    }

    let ingredients = 0;
    for (const name of INGREDIENTS) {
      const r = await tx.execute<{ id: string }>(sql`
        insert into ingredients (game_id, name)
        select ${gameId}, ${name}
        where not exists (
          select 1 from ingredients where game_id = ${gameId} and name = ${name}
        )
        returning id
      `);
      ingredients += r.length;
    }

    return { code, desserts, ingredients };
  });
}
