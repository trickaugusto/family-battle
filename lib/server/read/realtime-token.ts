import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { unwrap } from "./unwrap";

export type RealtimeTokenRead =
  | { ok: true; token: string; expiresAtMs: number }
  | { ok: false; status: 401 | 403 };

/**
 * JWT da sessão pro canal Broadcast privado (R13). O cookie é httpOnly (R1),
 * então o navegador pede o token aqui. Só sai pra um device do evento `code`:
 * é o mesmo token que o servidor já usa nas leituras RLS dessa pessoa, não dá
 * escrita nenhuma (não há policy de escrita) e expira com a sessão.
 */
export async function readRealtimeToken(client: SupabaseClient, code: string): Promise<RealtimeTokenRead> {
  // getClaims valida a assinatura; o getSession só devolve o token já validado.
  const { data: claims } = await client.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, status: 401 };
  const { data } = await client.auth.getSession();
  const session = data.session;
  if (!session?.expires_at) return { ok: false, status: 401 };

  const pub = unwrap<{ id: string }[]>(await client.rpc("event_public", { p_code: code }), "event_public");
  const eventId = pub?.[0]?.id;
  if (!eventId) return { ok: false, status: 403 };
  const devices = unwrap<{ event_id: string }[]>(
    await client.from("devices").select("event_id").eq("event_id", eventId),
    "devices",
  );
  if (!devices || devices.length === 0) return { ok: false, status: 403 };

  return { ok: true, token: session.access_token, expiresAtMs: session.expires_at * 1000 };
}

/** Resposta HTTP do token: nunca em cache (é da sessão e expira). */
export function realtimeTokenResponse(read: RealtimeTokenRead): Response {
  const headers = { "cache-control": "no-store" };
  if (!read.ok) return Response.json({ error: "forbidden" }, { status: read.status, headers });
  return Response.json({ token: read.token, expiresAtMs: read.expiresAtMs }, { headers });
}
