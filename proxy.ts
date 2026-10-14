import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { loadServerEnv } from "./lib/env";
import { sessionCookieOptions } from "./lib/server/supabase/cookie-options";

/**
 * Renova o token da sessão pelo servidor e reescreve o cookie (R1). Só age
 * quando já existe um cookie do Supabase; sem ele, deixa passar sem criar
 * sessão (a sessão nasce na server action de PIN, não no carregamento).
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasSession) return NextResponse.next();

  const response = NextResponse.next({ request });
  const env = loadServerEnv();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions: sessionCookieOptions(process.env.NODE_ENV === "production"),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // getUser() dispara a renovação do token quando necessário.
  await client.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)"],
};
