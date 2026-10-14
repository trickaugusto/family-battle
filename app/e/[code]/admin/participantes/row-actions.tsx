"use client";

import { useState, useTransition } from "react";

import type { Role } from "../../../../../lib/game/types";
import {
  removeAction,
  renameAction,
  setPaidAction,
} from "../../../../../lib/server/actions/participants";
import styles from "./participants.module.css";

export function RowActions({
  code,
  participantId,
  name,
  role,
  paid,
}: {
  code: string;
  participantId: string;
  name: string;
  role: Role;
  paid: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirmRemove, setConfirmRemove] = useState(false);

  function markPaid(next: boolean): void {
    startTransition(async () => {
      await setPaidAction(code, { participantId, paid: next });
    });
  }

  function rename(): void {
    const next = window.prompt(`Novo nome de ${name}:`, name);
    if (!next) return;
    startTransition(async () => {
      await renameAction(code, { participantId, name: next });
    });
  }

  function remove(): void {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    startTransition(async () => {
      await removeAction(code, { participantId });
    });
  }

  return (
    <div className={styles.actions}>
      {role === "cook" ? (
        <button
          type="button"
          className={`${styles.pill} ${paid ? styles.pillPaid : styles.pillUnpaid}`}
          disabled={pending}
          onClick={() => markPaid(!paid)}
        >
          {paid ? "Pago" : "Marcar pago"}
        </button>
      ) : null}
      <button type="button" className={styles.resetButton} disabled={pending} onClick={rename}>
        Renomear
      </button>
      <button type="button" className={styles.resetButton} disabled={pending} onClick={remove}>
        {confirmRemove ? "Confirmar" : "Remover"}
      </button>
    </div>
  );
}
