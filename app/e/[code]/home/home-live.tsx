"use client";

import { useEventChannel } from "../../../../lib/realtime/channel";

/**
 * Wrapper fino que mantém a home (Server Component) reativa ao canal do
 * evento. `useEventChannel` já dá `router.refresh()` na troca de fase, então a
 * home passa a acompanhar a fase sem o usuário dar F5 — fecha a dívida antiga
 * em que a home não assinava o canal. Não renderiza nada.
 */
export function HomeLive({ code }: { code: string }) {
  useEventChannel(code);
  return null;
}
