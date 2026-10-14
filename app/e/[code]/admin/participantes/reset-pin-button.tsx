"use client";

import { useState, useTransition } from "react";

import { resetPinAction } from "../../../../../lib/server/actions/identity";
import styles from "./participants.module.css";

type Phase = "idle" | "confirm" | "done";

export function ResetPinButton({ participantId }: { participantId: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [pending, startTransition] = useTransition();

  if (phase === "done") {
    return <span className={styles.resetDone}>PIN zerado</span>;
  }

  const label = phase === "confirm" ? "Confirmar reset" : "Resetar PIN";

  return (
    <button
      type="button"
      className={styles.resetButton}
      disabled={pending}
      onClick={() => {
        if (phase === "idle") {
          setPhase("confirm");
          return;
        }
        startTransition(async () => {
          const result = await resetPinAction({ participantId });
          if (result.ok) setPhase("done");
          else setPhase("idle");
        });
      }}
    >
      {label}
    </button>
  );
}
