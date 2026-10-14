"use client";

import { useState, useTransition } from "react";

import { changeRoleAction } from "../../../../lib/server/actions/participants";
import type { RoleToggle } from "../../../../lib/ui/role-toggle-view";
import styles from "./home.module.css";

export function RoleToggleButton({ code, toggle }: { code: string; toggle: RoleToggle }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!toggle.show) {
    return toggle.blockedNote ? <p className={styles.roleNote}>{toggle.blockedNote}</p> : null;
  }

  function change(): void {
    setError(null);
    startTransition(async () => {
      const result = await changeRoleAction(code, { target: toggle.target });
      if (!result.ok) setError("Não deu pra trocar agora. Tente de novo.");
    });
  }

  return (
    <div className={styles.roleBlock}>
      <button type="button" className={styles.roleButton} disabled={pending} onClick={change}>
        {toggle.label}
      </button>
      {error ? <p className={styles.roleNote}>{error}</p> : null}
    </div>
  );
}
