import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { battleId, resolveEvent } from "./event";

export interface VotesRead {
  voted: number;
  total: number;
}

type ProgressRow = { voted: number; total: number };

/**
 * Progresso do questionário ("11 de 14"), pela função agregada
 * `vote_progress` (security definer). Usada pelo contador do admin.
 */
export async function readVotes(client: SupabaseClient, code: string): Promise<VotesRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await battleId(client, ev.id);
  if (!gameId) return null;

  const rows = (await client.rpc("vote_progress", { p_game_id: gameId })).data as ProgressRow[] | null;
  const r = rows?.[0];
  return { voted: r?.voted ?? 0, total: r?.total ?? 0 };
}
