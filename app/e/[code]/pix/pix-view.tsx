"use client";

import { useState } from "react";

import { actionButtonClass } from "../../../_ui/button-spinner";
import { copyButtonLabel } from "./copy-button-label";
import styles from "./pix.module.css";

export function PixView({
  payload,
  whatsappUrl,
}: {
  payload: string;
  whatsappUrl: string | null;
}) {
  const [copied, setCopied] = useState(false);

  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <div className={styles.codeBox}>{payload}</div>
      <div className={styles.stack}>
        <button
          type="button"
          className={`${styles.primary} ${actionButtonClass}`}
          onClick={() => void copy()}
        >
          {copyButtonLabel(copied)}
        </button>
        {whatsappUrl ? (
          <a className={styles.secondary} href={whatsappUrl} target="_blank" rel="noreferrer">
            Mandar comprovante no WhatsApp
          </a>
        ) : null}
        <p className={styles.note}>O organizador confirma o pagamento no painel.</p>
      </div>
    </>
  );
}
