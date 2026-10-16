"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Provider do TanStack Query. As leituras do dia (odds, carteira, votos)
 * passam por route handlers e são invalidadas pelos avisos do Realtime
 * (seção 5 do spec). `useState` cria um único QueryClient por montagem do
 * app no cliente, sem recriá-lo a cada render.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // O Realtime é quem dispara a recarga; sem refetch automático ao
            // focar a janela (o canal já cobre o visibilitychange).
            refetchOnWindowFocus: false,
            staleTime: 5_000,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
