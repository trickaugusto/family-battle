"use client";

import { useState, useTransition } from "react";

import type { Phase } from "../../../../lib/game/types";
import { advancePhaseAction } from "../../../../lib/server/actions/phase";
import styles from "./admin.module.css";

export function AdvanceButton({ code, to, cta }: { code: string; to: Phase; cta: string }) {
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

  return (
    <>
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
        className={styles.cta}
        disabled={pending}
        onClick={() => go(confirmable)}
      >
        {confirmable ? "Avançar mesmo assim" : cta}
      </button>
    </>
  );
}
