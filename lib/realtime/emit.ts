import "server-only";

import { loadServerEnv } from "../env";
import type { RealtimeTopic } from "./topics";

/**
 * Emite um aviso pela API HTTP de Broadcast do Supabase (sem abrir websocket:
 * a Vercel não segura socket; o Supabase segura). A mensagem carrega só o
 * tópico do que mudou — nenhum dado. Chamada depois do commit de cada ação do
 * dia; uma falha de emissão não derruba a ação (o cliente recupera no reconnect
 * ou no visibilitychange, spec §5).
 */
export async function emitTopic(code: string, topic: RealtimeTopic): Promise<void> {
  const env = loadServerEnv();
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`;
  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        messages: [{ topic: `event:${code}`, event: "notice", payload: { t: topic } }],
      }),
      // O commit já aconteceu; o aviso não pode prender a server action. Se o
      // Supabase demorar, aborta em 2s — o cliente recupera no reconnect/visibility.
      signal: AbortSignal.timeout(2_000),
    });
  } catch {
    // Aviso é só um atalho de recarga; perdê-lo (timeout ou rede) não quebra nada.
  }
}
