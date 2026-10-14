import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { loadServerEnv } from "../../env";
import { sessionCookieOptions } from "./cookie-options";

/**
 * Cliente Supabase ligado à sessão da pessoa (cookie), usado nas leituras
 * dos server components e route handlers. A RLS vale com ele, ao contrário
 * da conexão direta do `lib/server/db.ts` (service role).
 */
export async function createSessionClient(): Promise<SupabaseClient> {
  const env = loadServerEnv();
  const store = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions: sessionCookieOptions(process.env.NODE_ENV === "production"),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) {
            store.set(name, value, options);
          }
        } catch {
          // Server components não deixam gravar cookie; o proxy renova o token.
        }
      },
    },
  });
}
