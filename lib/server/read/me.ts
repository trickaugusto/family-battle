import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { bpFromNumeric } from "../../game/odds";
import { resolveEvent } from "./event";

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
}

type BetRow = { market_id: string; option_id: string; stake: number; locked_odd: string; payout: number | null };
type VoteRow = { dish_id: string };

/**
 * O que é só do participante: os bilhetes dele (RLS `bets.read_own`) e o voto
 * da final (RLS `final_votes.read_own`). Usado pela tela de apostas pra marcar
 * o mercado já apostado e pela final pra lembrar o voto.
 */
export async function readMe(client: SupabaseClient, code: string): Promise<MeRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;

  const bets = (await client.from("bets").select("market_id, option_id, stake, locked_odd, payout")).data as
    | BetRow[]
    | null;
  const vote = (await client.from("final_votes").select("dish_id")).data as VoteRow[] | null;

  return {
    bets: (bets ?? []).map((b) => ({
      marketId: b.market_id,
      optionId: b.option_id,
      stake: b.stake,
      lockedOddBp: bpFromNumeric(b.locked_odd),
      payout: b.payout,
    })),
    finalVoteDishId: vote?.[0]?.dish_id ?? null,
  };
}
