"use client";

import { useState, useTransition } from "react";

import { drawNumberingAction } from "../../../../lib/server/actions/phase";
import { useCheckinDishes } from "../../../../lib/realtime/hooks";
import { buttonState } from "../../../../lib/ui/button-state";
import { isNumbered } from "../../../../lib/ui/tasting-table";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { CheckinList } from "./checkin-list";
import { TastingTable } from "./tasting-table";
import styles from "./admin.module.css";

/**
 * Check-in em dois momentos: (1) confirmar quem chegou e **sortear a
 * numeração** na cozinha — fecha o check-in e mostra a mesa pra pôr as
 * plaquinhas; (2) "Começar a degustação" (o botão de fase do painel) abre as
 * notas quando os pratos chegam na mesa. Os participantes não veem os números
 * antes disso.
 */
export function CheckinStep({ code, identity }: { code: string; identity: string }) {
  const checkin = useCheckinDishes(code, identity);
  const [pending, startTransition] = useTransition();
  const [messages, setMessages] = useState<string[]>([]);
  const [confirmable, setConfirmable] = useState(false);

  if (checkin.data && isNumbered(checkin.data.dishes)) {
    return (
      <>
        <TastingTable code={code} identity={identity} />
        <p className={styles.tastingHint}>Quando os pratos estiverem na mesa, comece a degustação.</p>
      </>
    );
  }

  const cta = buttonState({
    pending,
    idleLabel: confirmable ? "Sortear mesmo assim" : "Sortear numeração",
    pendingLabel: "Sorteando…",
  });

  const draw = (): void => {
    startTransition(async () => {
      const result = await drawNumberingAction(code, { confirm: confirmable });
      if (result.ok) {
        setMessages([]);
        setConfirmable(false);
        await checkin.refetch();
        return;
      }
      if (result.reason === "blocked") {
        setMessages(result.messages);
        setConfirmable(result.kind === "needs_confirm");
      }
    });
  };

  return (
    <>
      <CheckinList code={code} identity={identity} />
      {messages.length > 0 ? (
        <ul className={styles.warnList}>
          {messages.map((m) => (
            <li key={m} className={styles.warn}>
              {m}
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        className={`${styles.cta} ${actionButtonClass}`}
        disabled={cta.disabled}
        aria-busy={cta.busy}
        onClick={draw}
      >
        {cta.label}
        {cta.busy ? <ButtonSpinner /> : null}
      </button>
    </>
  );
}
