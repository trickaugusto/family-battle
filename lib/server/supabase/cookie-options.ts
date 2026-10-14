import type { CookieOptions } from "@supabase/ssr";

/** 400 dias em segundos — o teto que os navegadores aceitam para um cookie. */
const COOKIE_MAX_AGE = 34_560_000;

/**
 * Opções do cookie de sessão: httpOnly e de longa duração (R1), para o Safari
 * do iPhone não apagar a sessão entre o sorteio e o Natal. `secure` só em
 * produção, para o fluxo em http://localhost continuar funcionando.
 */
export function sessionCookieOptions(isProd: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    secure: isProd,
  };
}
