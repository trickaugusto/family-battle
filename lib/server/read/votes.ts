import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { withTx } from "../db";
import { loadSnapshot } from "../phase/snapshot";
import { resolveEvent } from "./event";

export interface VotesRead {
  voted: number;
  total: number;
}

/**
 * Progresso fase-aware pro contador do painel, derivado do mesmo
 * `loadSnapshot` que alimenta as pré-condições de avançar — assim o número
 * exibido bate com o aviso de bloqueio. Na degustação é "completou o
 * questionário" (não "começou"); no voto da final, os finalistas ficam fora do
 * universo. Usa a conexão de service (sem RLS) só pra contagem agregada.
 */
export async function readVotes(client: SupabaseClient, code: string): Promise<VotesRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;

  return withTx(async (tx) => {
    const snap = await loadSnapshot(tx, ev.id, Date.now());
    if (snap.phase === "final_voting" || snap.phase === "final_betting") {
      return { voted: snap.finalVoters.voted, total: snap.finalVoters.expected };
    }
    return { voted: snap.qualifVoters.completed, total: snap.qualifVoters.expected };
  });
}
