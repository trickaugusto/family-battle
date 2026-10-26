"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@supabase/supabase-js";

import { createTokenSource, fetchRealtimeToken } from "./token";
import { DEFAULT_REFRESH_ON, QUERY_KEYS, queryKeysForTopic, shouldRefreshPage, type RealtimeTopic } from "./topics";

/**
 * Assina o canal Broadcast privado `event:{code}` (única ligação do navegador
 * com o Supabase) e invalida as queries do tópico avisado. O Realtime recebe o
 * JWT da sessão pelo `accessToken` (R13) e a policy de `realtime.messages` só
 * deixa entrar device do evento (R12). Ao reconectar o
 * socket ou a aba voltar a ficar visível, refaz todas as queries do dia — o
 * aviso só adianta a recarga (spec §5). Nenhum dado passa pelo canal.
 */
export function useEventChannel(
  code: string,
  /** Avisos que refazem a página do servidor. Passe uma constante (vai nas deps). */
  refreshOn: readonly RealtimeTopic[] = DEFAULT_REFRESH_ON,
): void {
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return;

    const supabase = createClient(url, anonKey, {
      accessToken: createTokenSource(() => fetchRealtimeToken(code)),
    });

    const invalidateAll = (): void => {
      for (const key of QUERY_KEYS) {
        void queryClient.invalidateQueries({ queryKey: [key, code] });
      }
    };

    const channel = supabase
      .channel(`event:${code}`, { config: { private: true } })
      .on("broadcast", { event: "notice" }, (message) => {
        const topic = (message.payload as { t?: RealtimeTopic } | undefined)?.t;
        if (!topic) return;
        for (const key of queryKeysForTopic(topic)) {
          void queryClient.invalidateQueries({ queryKey: [key, code] });
        }
        // A fase muda o que telas renderizadas no servidor (home, painel)
        // mostram; o refresh recarrega essas partes sem o usuário dar F5.
        if (shouldRefreshPage(topic, refreshOn)) router.refresh();
      });

    // O supabase-js aplica o `accessToken` sem esperar; se o join sair antes,
    // vai com a anon key e o canal privado recusa. Então: token primeiro.
    let cancelled = false;
    supabase.realtime
      .setAuth()
      .then(() => {
        if (cancelled) return;
        channel.subscribe((status) => {
          // Reconexão: perde avisos enquanto esteve fora, então refaz tudo.
          if (status === "SUBSCRIBED") invalidateAll();
        });
      })
      .catch(() => {
        // Sem token (aparelho fora do evento, rede): a tela segue pelo visibilitychange.
      });

    const onVisible = (): void => {
      if (document.visibilityState === "visible") invalidateAll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [code, queryClient, refreshOn]);
}
