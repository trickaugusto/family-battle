"use client";

import type { SignupChoice } from "../../../../lib/ui/entry-state";
import styles from "./entry.module.css";

export function SignupStep({
  name,
  choice,
  error,
  pending,
  onName,
  onChoice,
  onSubmit,
  onBack,
}: {
  name: string;
  choice: SignupChoice;
  error: string | null;
  pending: boolean;
  onName: (name: string) => void;
  onChoice: (choice: SignupChoice) => void;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const canSubmit = name.trim().length > 0 && !pending;
  return (
    <>
      <div className={styles.block}>
        <h1 className={styles.title}>Cadastre-se</h1>
        <p className={styles.subtitle}>Seu nome e se você vai cozinhar. Depois você cria um PIN.</p>
      </div>

      <input
        className={styles.textInput}
        value={name}
        onChange={(e) => onName(e.target.value)}
        placeholder="Seu nome"
        maxLength={40}
        aria-label="Seu nome"
        autoComplete="off"
      />

      <div className={styles.choiceGrid}>
        <button
          type="button"
          className={`${styles.choice} ${choice === "cook" ? styles.choiceOn : ""}`}
          aria-pressed={choice === "cook"}
          onClick={() => onChoice("cook")}
        >
          Vou cozinhar
        </button>
        <button
          type="button"
          className={`${styles.choice} ${choice === "guest" ? styles.choiceOn : ""}`}
          aria-pressed={choice === "guest"}
          onClick={() => onChoice("guest")}
        >
          Só como e voto
        </button>
      </div>

      {choice === "cook" ? (
        <p className={styles.footerNote}>Cozinheiro paga R$10 de inscrição (Pix) depois do PIN.</p>
      ) : null}

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.spacer} />
      <div className={styles.stack}>
        <button type="button" className={styles.primary} disabled={!canSubmit} onClick={onSubmit}>
          Continuar
        </button>
        <button type="button" className={styles.secondary} onClick={onBack}>
          Voltar
        </button>
      </div>
    </>
  );
}
