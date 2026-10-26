/** Token do canal privado como o `/api/e/[code]/realtime-token` devolve. */
export interface FetchedToken {
  token: string;
  expiresAtMs: number;
}

/** Margem antes de expirar em que já pedimos outro token. */
const REFRESH_MARGIN_MS = 60_000;

/**
 * Fonte de token pro `accessToken` do supabase-js: guarda o token e só pede
 * outro quando faltar menos de 60 s pra expirar. Chamadas simultâneas dividem
 * a mesma requisição; uma falha não fica guardada (a próxima chamada tenta de novo).
 */
export function createTokenSource(
  fetchToken: () => Promise<FetchedToken>,
  now: () => number = Date.now,
): () => Promise<string> {
  let current: FetchedToken | null = null;
  let pending: Promise<FetchedToken> | null = null;

  return async () => {
    if (current && now() < current.expiresAtMs - REFRESH_MARGIN_MS) return current.token;
    pending ??= fetchToken().finally(() => {
      pending = null;
    });
    current = await pending;
    return current.token;
  };
}

/** Pede o token do canal privado ao servidor (o cookie da sessão vai junto). */
export async function fetchRealtimeToken(code: string): Promise<FetchedToken> {
  const res = await fetch(`/api/e/${code}/realtime-token`, { cache: "no-store" });
  if (!res.ok) throw new Error(`realtime-token → ${res.status}`);
  return (await res.json()) as FetchedToken;
}
