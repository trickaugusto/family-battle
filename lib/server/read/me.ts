import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { sql } from "drizzle-orm";

import { bpFromNumeric } from "../../game/odds";
import { db } from "../db";
import { signMediaUrls } from "../media/sign";
import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

export interface MyBet {
  marketId: string;
  optionId: string;
  stake: number;
  lockedOddBp: number;
  payout: number | null;
}

export interface MeRead {
  bets: MyBet[];
  finalVoteDishId: string | null;
  /** Cozinheiro de um prato finalista: não vota nem aposta na final. */
  isFinalist: boolean;
  /** Admin: não vota, não aposta, não dá nota. */
  isAdmin: boolean;
  /**
   * Prato do próprio cozinheiro, a partir de draw_closed (quando os pratos
   * nascem), sem esperar o check-in — é o alvo da foto da sobremesa. Null pra
   * quem não cozinha.
   */
  ownDishId: string | null;
  /** Foto já enviada da sobremesa (URL assinada), pra mostrar no lugar do botão. */
  ownDishPhotoUrl: string | null;
}

type Eligibility = Pick<MeRead, "isFinalist" | "isAdmin" | "ownDishId"> & { ownDishPhotoPath: string | null };
const NOBODY: Eligibility = { isFinalist: false, isAdmin: false, ownDishId: null, ownDishPhotoPath: null };

type BetRow = { market_id: string; option_id: string; stake: number; locked_odd: string; payout: number | null };
type VoteRow = { dish_id: string };

/**
 * Papel e condição de finalista do próprio aparelho, pela conexão de service:
 * `dish_secrets` fica escondido do cliente até grand_reveal, mas a tela da
 * final precisa saber se o cozinheiro é finalista pra não oferecer voto/aposta
 * que o servidor vai recusar. Keyed pelo auth_uid; não revela nada de terceiros.
 */
async function eligibility(authUid: string, gameId: string): Promise<Eligibility> {
  const rows = await db.execute<{ is_finalist: boolean; is_admin: boolean; own_dish_id: string | null; own_dish_photo: string | null }>(sql`
    select
      exists (
        select 1 from results r
        join dish_secrets ds on ds.dish_id = r.dish_id
        join devices dev on dev.participant_id = ds.cook_id
        where r.game_id = ${gameId} and r.stage = 'qualif' and r.rank in (1, 2) and dev.auth_uid = ${authUid}
      ) as is_finalist,
      exists (
        select 1 from devices dev
        join participants p on p.id = dev.participant_id
        where dev.auth_uid = ${authUid} and p.role = 'admin'
      ) as is_admin,
      (
        select d.id from dishes d
        join dish_secrets ds on ds.dish_id = d.id
        join devices dev on dev.participant_id = ds.cook_id
        where d.game_id = ${gameId} and dev.auth_uid = ${authUid}
        limit 1
      ) as own_dish_id,
      (
        select d.photo_path from dishes d
        join dish_secrets ds on ds.dish_id = d.id
        join devices dev on dev.participant_id = ds.cook_id
        where d.game_id = ${gameId} and dev.auth_uid = ${authUid}
        limit 1
      ) as own_dish_photo
  `);
  return {
    isFinalist: rows[0]?.is_finalist ?? false,
    isAdmin: rows[0]?.is_admin ?? false,
    ownDishId: rows[0]?.own_dish_id ?? null,
    ownDishPhotoPath: rows[0]?.own_dish_photo ?? null,
  };
}

/**
 * O que é só do participante: os bilhetes dele (RLS `bets.read_own`) e o voto
 * da final (RLS `final_votes.read_own`). Usado pela tela de apostas pra marcar
 * o mercado já apostado e pela final pra lembrar o voto.
 */
export async function readMe(client: SupabaseClient, code: string, authUid: string): Promise<MeRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await battleId(client, ev.id);

  const bets = unwrap<BetRow[]>(
    await client.from("bets").select("market_id, option_id, stake, locked_odd, payout"),
    "bets",
  );
  const vote = unwrap<VoteRow[]>(await client.from("final_votes").select("dish_id"), "final_votes");
  const { isFinalist, isAdmin, ownDishId, ownDishPhotoPath } = gameId ? await eligibility(authUid, gameId) : NOBODY;
  const urls = await signMediaUrls([ownDishPhotoPath]);

  return {
    bets: (bets ?? []).map((b) => ({
      marketId: b.market_id,
      optionId: b.option_id,
      stake: b.stake,
      lockedOddBp: bpFromNumeric(b.locked_odd),
      payout: b.payout,
    })),
    finalVoteDishId: vote?.[0]?.dish_id ?? null,
    isFinalist,
    isAdmin,
    ownDishId,
    ownDishPhotoUrl: ownDishPhotoPath ? urls.get(ownDishPhotoPath) ?? null : null,
  };
}
