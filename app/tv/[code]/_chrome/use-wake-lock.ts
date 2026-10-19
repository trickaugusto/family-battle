"use client";

import { useEffect } from "react";

/**
 * Mantém a TV acesa enquanto a cena está no ar (a sala não toca na TV). A API
 * Screen Wake Lock não existe em todo navegador nem fora de HTTPS/localhost —
 * nesse caso o hook não faz nada (fallback silencioso), sem erro no console.
 *
 * O lock cai sozinho quando a aba perde o foco; ao voltar a ficar visível, o
 * hook o repede.
 */
export function useWakeLock(): void {
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: "screen"): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let released = false;

    const acquire = async (): Promise<void> => {
      try {
        sentinel = await nav.wakeLock!.request("screen");
      } catch {
        // Negado (sem foco, bateria, permissão): sem drama, a TV só não trava.
      }
    };

    void acquire();

    const onVisible = (): void => {
      if (document.visibilityState === "visible" && !released) void acquire();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}

/** Subconjunto do `WakeLockSentinel` que usamos (evita depender do lib DOM). */
interface WakeLockSentinelLike {
  release(): Promise<void>;
}
