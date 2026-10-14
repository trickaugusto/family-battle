import "server-only";

import { cache } from "react";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createSessionClient } from "./supabase/session-client";

/**
 * Resolve o uid a partir dos claims do JWT, validados localmente por
 * `getClaims()` (sem round-trip ao Auth). Envolto em `React.cache()` para
 * deduplicar a resolução por render do servidor: proxy, página e helpers
 * aninhados chamam `getAuthUid` com o mesmo `SupabaseClient` (criado por
 * requisição em `createSessionClient`), e o `cache()` — escopo por-render,
 * sem vazar entre usuários — garante uma única chamada a `getClaims` por
 * requisição. A chave do cache é o próprio client, então renders de
 * requisições diferentes nunca compartilham resultado.
 */
const resolveAuthUid = cache(async (client: SupabaseClient): Promise<string | null> => {
  const { data } = await client.auth.getClaims();
  return data?.claims?.sub ?? null;
});

/** auth.uid() da sessão atual (lido dos claims do JWT), ou null se não houver usuário. */
export async function getAuthUid(client: SupabaseClient): Promise<string | null> {
  return resolveAuthUid(client);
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
