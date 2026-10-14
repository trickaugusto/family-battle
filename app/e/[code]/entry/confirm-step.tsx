"use client";

import styles from "./entry.module.css";

export function ConfirmStep({
  name,
  onConfirm,
  onBack,
}: {
  name: string;
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <div className={styles.centerBlock}>
        <span className={styles.kicker}>CONFIRMA</span>
        <h1 className={styles.confirmTitle}>Você é {name}?</h1>
        <p className={styles.subtitle}>Depois de criar o PIN, esse nome fica sendo seu.</p>
      </div>
      <div className={styles.stack}>
        <button type="button" className={styles.primary} onClick={onConfirm}>
          Sou eu
        </button>
        <button type="button" className={styles.secondary} onClick={onBack}>
          Não, voltar pra lista
        </button>
      </div>
    </>
  );
}
