"use client";

import { useState, useTransition } from "react";

import type { Role } from "../../../../../lib/game/types";
import { removeAction, setPaidAction } from "../../../../../lib/server/actions/participants";
import { RenameModal } from "./rename-modal";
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
  const [renaming, setRenaming] = useState(false);

  function markPaid(next: boolean): void {
    startTransition(async () => {
      await setPaidAction(code, { participantId, paid: next });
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
    <>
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
        <button
          type="button"
          className={styles.resetButton}
          disabled={pending}
          onClick={() => setRenaming(true)}
        >
          Renomear
        </button>
        <button type="button" className={styles.resetButton} disabled={pending} onClick={remove}>
          {confirmRemove ? "Confirmar" : "Remover"}
        </button>
      </div>

      {renaming ? (
        <RenameModal
          code={code}
          participantId={participantId}
          currentName={name}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </>
  );
}
