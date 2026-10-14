"use client";

import { useTransition } from "react";

import { switchPersonAction } from "../../../../lib/server/actions/identity";
import styles from "./home.module.css";

export function SwitchPersonButton({ code }: { code: string }) {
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
