import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { loadServerEnv } from "./lib/env";
import { sessionCookieOptions } from "./lib/server/supabase/cookie-options";

/**
 * Erro de sessão "morta": o cookie aponta pra um token que não existe mais
 * (ex.: depois de um `db:reset` que apagou os usuários do Auth). Não é
 * problema — o fluxo cria uma sessão nova na próxima server action de PIN.
 * Reconhecer esses códigos deixa o `proxy` limpar o cookie em silêncio em vez
 * de deixar o Supabase logar um AuthApiError a cada carga.
 */
const STALE_SESSION_CODES = new Set(["refresh_token_not_found", "bad_jwt", "session_not_found"]);

export function isStaleSessionError(error: { code?: string } | null): boolean {
  return error?.code !== undefined && STALE_SESSION_CODES.has(error.code);
}

/**
 * Renova o token da sessão pelo servidor e reescreve o cookie (R1). Só age
 * quando já existe um cookie do Supabase; sem ele, deixa passar sem criar
 * sessão (a sessão nasce na server action de PIN, não no carregamento).
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const sbCookies = request.cookies.getAll().filter((c) => c.name.startsWith("sb-"));
  if (sbCookies.length === 0) return NextResponse.next();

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
  const { error } = await client.auth.getUser();
  // Cookie apontando pra sessão inexistente: limpa e segue, sem ruído no log.
  if (isStaleSessionError(error)) {
    for (const c of sbCookies) response.cookies.delete(c.name);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)"],
};
