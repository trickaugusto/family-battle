"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import type { Role } from "../../../../../lib/game/types";
import { removeAction, setPaidAction } from "../../../../../lib/server/actions/participants";
import { resetPinAction } from "../../../../../lib/server/actions/identity";
import { RenameModal } from "./rename-modal";
import styles from "./participants.module.css";

/**
 * Ações do organizador sobre um participante, num menu "..." pra não estourar
 * a largura da linha (antes eram 4 botões lado a lado espremendo o nome).
 * Marcar/desmarcar pago, renomear, remover e resetar PIN entram no menu; o
 * selo "Pago" fica fora, como status de leitura.
 */
export function RowActions({
  code,
  participantId,
  name,
  role,
  paid,
  hasPin,
}: {
  code: string;
  participantId: string;
  name: string;
  role: Role;
  paid: boolean;
  hasPin: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pinReset, setPinReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fecha o menu ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close(): void {
    setOpen(false);
    setConfirmRemove(false);
  }

  function markPaid(next: boolean): void {
    startTransition(async () => {
      await setPaidAction(code, { participantId, paid: next });
      close();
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

  function resetPin(): void {
    startTransition(async () => {
      const result = await resetPinAction({ participantId });
      if (result.ok) setPinReset(true);
      close();
    });
  }

  return (
    <div className={styles.rowActions} ref={menuRef}>
      {role === "cook" && paid ? <span className={styles.paidTag}>Pago</span> : null}
      {pinReset ? <span className={styles.resetDone}>PIN zerado</span> : null}

      <button
        type="button"
        className={styles.kebab}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Ações de ${name}`}
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
      >
        ⋯
      </button>

      {open ? (
        <div className={styles.menu} role="menu">
          {role === "cook" ? (
            <button type="button" role="menuitem" className={styles.menuItem} disabled={pending} onClick={() => markPaid(!paid)}>
              {paid ? "Desmarcar pago" : "Marcar pago"}
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            disabled={pending}
            onClick={() => {
              setRenaming(true);
              close();
            }}
          >
            Renomear
          </button>
          {hasPin ? (
            <button type="button" role="menuitem" className={styles.menuItem} disabled={pending} onClick={resetPin}>
              Resetar PIN
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={`${styles.menuItem} ${styles.menuItemDanger}`}
            disabled={pending}
            onClick={remove}
          >
            {confirmRemove ? "Confirmar remoção" : "Remover"}
          </button>
        </div>
      ) : null}

      {renaming ? (
        <RenameModal
          code={code}
          participantId={participantId}
          currentName={name}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </div>
  );
}
