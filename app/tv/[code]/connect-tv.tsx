"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { connectTvAction } from "../../../lib/server/actions/tv";
import { buttonState } from "../../../lib/ui/button-state";
import { actionButtonClass, ButtonSpinner } from "../../_ui/button-spinner";
import styles from "./tv.module.css";

/**
 * Tela sóbria de vínculo da TV (D14): um toque em "Conectar esta TV" cria a
 * sessão anônima e o `devices` `kind='tv'`. É um passo só, uma vez — depois a
 * TV abre direto no shell.
 */
export function ConnectTv({ code }: { code: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const state = buttonState({ pending, idleLabel: "Conectar esta TV", pendingLabel: "Conectando…" });

  const connect = (): void => {
    setError(null);
    startTransition(async () => {
      const result = await connectTvAction(code);
      if (result.ok) {
        router.refresh();
        return;
      }
      setError(
        result.reason === "device_is_participant"
          ? "Este aparelho já é de um participante. Abra a TV no navegador da própria TV."
          : "Não achamos esse evento. Confere as 4 letras.",
      );
    });
  };

  return (
    <main className={styles.connect}>
      <span className={styles.connectKicker}>FAMILY BATTLE · TV</span>
      <h1 className={styles.connectCode}>{code}</h1>
      <p className={styles.connectHint}>Um passo só, uma vez: conecte esta TV ao evento.</p>
      <button
        type="button"
        className={`${styles.connectButton} ${actionButtonClass}`}
        onClick={connect}
        disabled={state.disabled}
        aria-busy={state.busy}
      >
        {state.busy ? <ButtonSpinner /> : null}
        {state.label}
      </button>
      {error ? (
        <p className={styles.connectError} role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}
