"use client";

import { useTransition } from "react";

import { switchPersonAction } from "../../../../lib/server/actions/identity";
import { buttonState } from "../../../../lib/ui/button-state";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import styles from "./admin.module.css";

/** Sai da conta do organizador neste aparelho e volta pra lista de nomes. */
export function SwitchPersonLink({ code }: { code: string }) {
  const [pending, startTransition] = useTransition();
  const cta = buttonState({ pending, idleLabel: "Trocar de pessoa", pendingLabel: "Trocando…" });
  return (
    <button
      type="button"
      className={`${styles.switchLink} ${actionButtonClass}`}
      disabled={cta.disabled}
      aria-busy={cta.busy}
      onClick={() => startTransition(() => switchPersonAction(code))}
    >
      {cta.label}
      {cta.busy ? <ButtonSpinner /> : null}
    </button>
  );
}
