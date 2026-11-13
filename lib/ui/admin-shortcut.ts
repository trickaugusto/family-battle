export interface AdminShortcut {
  href: string;
}

/**
 * Atalho fixo "Painel": só pra quem é admin e fora do próprio painel
 * (`/e/[code]/admin` e subpáginas). Enquanto o papel não é conhecido, nada.
 */
export function adminShortcut(input: {
  isAdmin: boolean | undefined;
  pathname: string;
  code: string;
}): AdminShortcut | null {
  if (!input.isAdmin) return null;
  const base = `/e/${input.code}/admin`;
  if (input.pathname === base || input.pathname.startsWith(`${base}/`)) return null;
  return { href: base };
}
