"use client";

import { useState, useTransition } from "react";

import { renameAction } from "../../../../../lib/server/actions/participants";
import { renameSaveButton, shouldPersistRename } from "../../../../../lib/ui/admin-forms-cta";
import { actionButtonClass, ButtonSpinner } from "../../../../_ui/button-spinner";
import styles from "./participants.module.css";

const RENAME_ERRORS: Record<string, string> = {
  name_taken: "Esse nome já foi usado. Escolha outro.",
  invalid_name: "Nome inválido.",
  forbidden: "Sem permissão.",
  not_found: "Participante não encontrado.",
};

export function RenameModal({
  code,
  participantId,
  currentName,
  onClose,
}: {
  code: string;
  participantId: string;
  currentName: string;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(currentName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const save = renameSaveButton({ pending });

  function persist(): void {
    if (!shouldPersistRename(draft, currentName)) {
      onClose();
      return;
    }
    const next = draft.trim();
    startTransition(async () => {
      const result = await renameAction(code, { participantId, name: next });
      if (result.ok) onClose();
      else setError(RENAME_ERRORS[result.reason] ?? "Não deu pra renomear.");
    });
  }

  return (
    <div
      className={styles.overlay}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Renomear participante">
        <h2 className={styles.modalTitle}>Renomear</h2>
        <p className={styles.modalSub}>Novo nome de {currentName}.</p>
        <input
          className={styles.modalInput}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          maxLength={40}
          aria-label="Novo nome"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") persist();
            if (e.key === "Escape") onClose();
          }}
        />
        {error ? <p className={styles.modalError}>{error}</p> : null}
        <div className={styles.modalButtons}>
          <button
            type="button"
            className={`${styles.modalSave} ${actionButtonClass}`}
            disabled={save.disabled}
            aria-busy={save.busy}
            onClick={persist}
          >
            {save.busy ? <ButtonSpinner /> : null}
            {save.label}
          </button>
          <button type="button" className={styles.modalCancel} disabled={pending} onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
