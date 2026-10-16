"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./admin.module.css";

/**
 * Card do evento: o código grande, o atalho pra TV e o botão de copiar o link.
 * O QR de verdade entra com a TV (Plano 7); por ora o código é o destaque.
 */
export function EventQrCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  function share(): void {
    const url = `${window.location.origin}/e/${code}`;
    void navigator.clipboard?.writeText(url).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => setCopied(false),
    );
  }

  return (
    <section className={styles.qrCard}>
      <span className={styles.qrLabel}>CÓDIGO DO EVENTO</span>
      <span className={styles.qrCode}>{code}</span>
      <div className={styles.qrButtons}>
        <Link href={`/tv/${code}`} className={styles.qrPrimary}>
          Na TV
        </Link>
        <button type="button" className={styles.qrSecondary} onClick={share}>
          {copied ? "Link copiado" : "Copiar link"}
        </button>
      </div>
    </section>
  );
}
