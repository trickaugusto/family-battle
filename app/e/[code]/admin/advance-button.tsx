"use client";

import { useState, useTransition } from "react";

import type { Phase } from "../../../../lib/game/types";
import { advancePhaseAction } from "../../../../lib/server/actions/phase";
import { advanceCtaState } from "../../../../lib/ui/admin-day-cta";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import styles from "./admin.module.css";

export function AdvanceButton({
  code,
  to,
  cta: ctaLabel,
  warn = null,
}: {
  code: string;
  to: Phase;
  cta: string;
  /** Aviso do estágio, mostrado antes de tentar avançar (ex.: pendências de pagamento). */
  warn?: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [blocking, setBlocking] = useState<string[]>([]);
  const [confirmable, setConfirmable] = useState(false);

  function go(confirm: boolean): void {
    startTransition(async () => {
      const result = await advancePhaseAction(code, { to, confirm });
      if (result.ok) {
        setBlocking([]);
        setConfirmable(false);
        return;
      }
      if (result.reason === "blocked") {
        setBlocking(result.messages);
        // Avisos (needs_confirm) passam ao reconfirmar; bloqueios de verdade não.
        setConfirmable(result.kind === "needs_confirm");
      }
    });
  }

  const cta = advanceCtaState({ pending, confirmable, cta: ctaLabel });

  return (
    <>
      {warn && blocking.length === 0 ? <p className={styles.warn}>{warn}</p> : null}
      {blocking.length > 0 ? (
        <ul className={styles.warnList}>
          {blocking.map((b) => (
            <li key={b} className={styles.warn}>
              {b}
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        className={`${styles.cta} ${actionButtonClass}`}
        disabled={cta.disabled}
        aria-busy={cta.busy}
        onClick={() => go(confirmable)}
      >
        {cta.label}
        {cta.busy ? <ButtonSpinner /> : null}
      </button>
    </>
  );
}
