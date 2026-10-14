"use client";

import { useTransition } from "react";

import { switchPersonAction } from "../../../../lib/server/actions/identity";
import styles from "./admin.module.css";

/** Sai da conta do organizador neste aparelho e volta pra lista de nomes. */
export function SwitchPersonLink({ code }: { code: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={styles.switchLink}
      disabled={pending}
      onClick={() => startTransition(() => switchPersonAction(code))}
    >
      Trocar de pessoa
    </button>
  );
}
