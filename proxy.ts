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
const STALE_SESSION_CODES = new Set([
  "refresh_token_not_found",
  "bad_jwt",
  "session_not_found",
  // `getClaims()` valida o JWT localmente; token expirado/assinatura inválida
  // chega como `AuthInvalidJwtError`, cujo código é `invalid_jwt`.
  "invalid_jwt",
]);

export function isStaleSessionError(error: { code?: string } | null): boolean {
  return error?.code !== undefined && STALE_SESSION_CODES.has(error.code);
}

/**
 * Renova o token da sessão pelo servidor e reescreve o cookie (R1). Só age
 * quando já existe um cookie do Supabase; sem ele, deixa passar sem criar
 * sessão (a sessão nasce na server action de PIN, não no carregamento).
 *
 * A validação do JWT agora é feita por `getClaims()`, que confere a assinatura
 * localmente (sem round-trip ao Auth) e ainda dispara o refresh quando o
 * access token expirou. Como `getClaims()` não vai ao servidor, ele não detecta
 * um token "órfão" (usuário apagado por `db:reset`, mas assinatura ainda
 * válida) do mesmo jeito que `getUser()`; por isso, além dos códigos de erro de
 * sessão morta, limpamos o cookie quando a requisição tinha cookie `sb-` mas
 * `getClaims()` não resolveu claims (`data` nulo/sem `sub`). Isso evita o
 * AuthApiError repetido no log sem derrubar sessões com assinatura legítima.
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

  // getClaims() valida o JWT localmente e dispara a renovação quando necessário.
  const { data, error } = await client.auth.getClaims();
  // Cookie apontando pra sessão inexistente ou não resolvida: limpa e segue,
  // sem ruído no log. Como já há cookie `sb-` (early-return acima), a ausência
  // de `claims.sub` indica sessão morta/órfã.
  if (isStaleSessionError(error) || !data?.claims?.sub) {
    for (const c of sbCookies) response.cookies.delete(c.name);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)"],
};
