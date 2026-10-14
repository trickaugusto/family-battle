import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createSessionClient } from "./supabase/session-client";

/** auth.uid() da sessão atual, ou null se não houver usuário. */
export async function getAuthUid(client: SupabaseClient): Promise<string | null> {
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Garante um auth.uid() estável para o aparelho. Se ainda não há usuário,
 * cria uma sessão anônima — o que grava o cookie httpOnly pelo servidor (R1).
 * Só pode ser chamado dentro de uma server action (as leituras não criam
 * sessão, para a prévia de link não gerar usuários à toa).
 */
export async function ensureAuthUid(): Promise<string> {
  const client = await createSessionClient();
  const existing = await getAuthUid(client);
  if (existing) return existing;

  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) {
    throw error ?? new Error("não foi possível criar a sessão anônima");
  }
  return data.user.id;
}
