import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { listPublicTables } from "../db/helpers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error("Supabase env ausente — rode os testes com --env-file=.env.local");
}

/** Cliente Supabase com a anon key (papel `anon`, sem sessão). */
export function anonClient(): SupabaseClient {
  return createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Cliente Supabase autenticado como usuário anônimo (papel `authenticated`). */
export async function authedClient(): Promise<SupabaseClient> {
  const client = createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return client;
}

/** Retorna o auth.uid() da sessão de um cliente autenticado. */
export async function authUid(client: SupabaseClient): Promise<string> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw error ?? new Error("sem usuário");
  return data.user.id;
}

export { listPublicTables };
