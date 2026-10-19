"use client";

import { useState } from "react";

import { closeEventView, type CloseStage } from "../../../../lib/ui/close-event-view";
import styles from "./close-event.module.css";

interface Props {
  label: string;
  pending: boolean;
  /** Avisos do servidor (ex.: presentes ainda na fila). */
  messages: string[];
  /** O servidor pediu uma segunda confirmação (`needs_confirm`). */
  serverAsksConfirm: boolean;
  onConfirm: (confirm: boolean) => void;
  onCancel: () => void;
}

/**
 * Encerrar o evento: controle discreto no fim do painel, separado do
 * "Vendido!" por um divisor e bastante espaço, e sempre com confirmação no
 * cliente antes de chamar o servidor.
 */
export function CloseEventControl({ label, pending, messages, serverAsksConfirm, onConfirm, onCancel }: Props) {
  const [stage, setStage] = useState<CloseStage>("idle");
  const view = closeEventView(stage, serverAsksConfirm);

  return (
    <div className={styles.zone}>
      {view ? (
        <div className={styles.card}>
          <p className={styles.question}>{view.question}</p>
          {messages.length > 0 ? (
            <ul className={styles.messages} role="alert">
              {messages.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : null}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.back}
              disabled={pending}
              onClick={() => {
                setStage("idle");
                onCancel();
              }}
            >
              {view.back}
            </button>
            <button type="button" className={styles.confirm} disabled={pending} onClick={() => onConfirm(serverAsksConfirm)}>
              {view.confirm}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={styles.trigger} disabled={pending} onClick={() => setStage("confirming")}>
          {label}
        </button>
      )}
    </div>
  );
}
