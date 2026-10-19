import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { loadServerEnv } from "../../env";

/**
 * Cliente Supabase com o service role, só pro **Storage** (o resto do servidor
 * fala com o banco pelo Drizzle em `lib/server/db.ts`). O bucket de mídia é
 * privado e não tem policy pra anon/authenticated: quem assina upload e
 * leitura é este cliente, no servidor. A chave nunca sai daqui — ela não tem
 * prefixo `NEXT_PUBLIC_`, então o bundle do cliente nem a enxerga.
 */
export function createServiceClient(): SupabaseClient {
  const env = loadServerEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
