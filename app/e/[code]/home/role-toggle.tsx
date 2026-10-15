"use client";

import { useState, useTransition } from "react";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { buttonState } from "../../../../lib/ui/button-state";
import { changeRoleAction } from "../../../../lib/server/actions/participants";
import type { RoleToggle } from "../../../../lib/ui/role-toggle-view";
import styles from "./home.module.css";

export function RoleToggleButton({ code, toggle }: { code: string; toggle: RoleToggle }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!toggle.show) {
    return toggle.blockedNote ? <p className={styles.roleNote}>{toggle.blockedNote}</p> : null;
  }

  const state = buttonState({ pending, idleLabel: toggle.label });

  function change(): void {
    setError(null);
    startTransition(async () => {
      const result = await changeRoleAction(code, { target: toggle.target });
      if (!result.ok) setError("Não deu pra trocar agora. Tente de novo.");
    });
  }

  return (
    <div className={styles.roleBlock}>
      <button
        type="button"
        className={`${styles.roleButton} ${actionButtonClass}`}
        disabled={state.disabled}
        aria-busy={state.busy}
        onClick={change}
      >
        {state.label}
        {state.busy ? <ButtonSpinner /> : null}
      </button>
      {error ? <p className={styles.roleNote}>{error}</p> : null}
    </div>
  );
}
