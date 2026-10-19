"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import type { Role } from "../../../../../lib/game/types";
import { removeAction, setPaidAction } from "../../../../../lib/server/actions/participants";
import { resetPinAction } from "../../../../../lib/server/actions/identity";
import { removeConfirmButton } from "../../../../../lib/ui/admin-forms-cta";
import { buttonState } from "../../../../../lib/ui/button-state";
import { actionButtonClass, ButtonSpinner } from "../../../../_ui/button-spinner";
import { RenameModal } from "./rename-modal";
import styles from "./participants.module.css";

/**
 * Ações do organizador sobre um participante, num menu "..." pra não estourar
 * a largura da linha (antes eram 4 botões lado a lado espremendo o nome).
 * Marcar/desmarcar pago, renomear, remover e resetar PIN entram no menu; o
 * selo "Pago" fica fora, como status de leitura. O kebab apenas abre/fecha o
 * menu (não é botão de ação), então não leva spinner nem `aria-busy`; os itens
 * do menu disparam server actions e carregam o feedback.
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

  const payButton = buttonState({
    pending,
    idleLabel: paid ? "Desmarcar pago" : "Marcar pago",
    pendingLabel: paid ? "Desmarcando…" : "Marcando…",
  });
  const renameButton = buttonState({ pending, idleLabel: "Renomear" });
  const resetButton = buttonState({ pending, idleLabel: "Resetar PIN", pendingLabel: "Resetando…" });
  const remove = removeConfirmButton({ pending, confirming: confirmRemove });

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

  function removeParticipant(): void {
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
            <button
              type="button"
              role="menuitem"
              className={`${styles.menuItem} ${actionButtonClass}`}
              disabled={payButton.disabled}
              aria-busy={payButton.busy}
              onClick={() => markPaid(!paid)}
            >
              {payButton.busy ? <ButtonSpinner /> : null}
              {payButton.label}
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={`${styles.menuItem} ${actionButtonClass}`}
            disabled={renameButton.disabled}
            aria-busy={renameButton.busy}
            onClick={() => {
              setRenaming(true);
              close();
            }}
          >
            {renameButton.label}
          </button>
          {hasPin ? (
            <button
              type="button"
              role="menuitem"
              className={`${styles.menuItem} ${actionButtonClass}`}
              disabled={resetButton.disabled}
              aria-busy={resetButton.busy}
              onClick={resetPin}
            >
              {resetButton.busy ? <ButtonSpinner /> : null}
              {resetButton.label}
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={`${styles.menuItem} ${styles.menuItemDanger} ${actionButtonClass}`}
            disabled={remove.disabled}
            aria-busy={remove.busy}
            onClick={removeParticipant}
          >
            {remove.busy ? <ButtonSpinner /> : null}
            {remove.label}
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
