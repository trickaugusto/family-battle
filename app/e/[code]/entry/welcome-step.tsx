"use client";

import Link from "next/link";

import styles from "./entry.module.css";

export function WelcomeStep({ name, code }: { name: string; code: string }) {
  return (
    <>
      <div className={styles.centerBlock}>
        <span className={styles.check} aria-hidden>
          ✓
        </span>
        <h1 className={styles.welcomeTitle}>Bem-vindo, {name}!</h1>
        <p className={styles.welcomeText}>
          Anote seu PIN. Este celular fica lembrado; se trocar de aparelho, é só ler o QR de novo e
          usar o PIN. Celular dividido? Use &quot;Trocar de pessoa&quot; no início.
        </p>
      </div>
      <Link href={`/e/${code}`} className={styles.primary} style={{ display: "grid", placeItems: "center" }}>
        Ir pro início
      </Link>
    </>
  );
}
