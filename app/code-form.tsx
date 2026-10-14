"use client";

import { useActionState, useId, useState } from "react";

import { findEventAction, type FindEventState } from "../lib/server/actions/identity";
import styles from "./entry.module.css";

const initial: FindEventState = {};

export function CodeForm() {
  const [state, action, pending] = useActionState(findEventAction, initial);
  const [code, setCode] = useState("");
  const errorId = useId();
  const ready = code.trim().length === 4;

  return (
    <form action={action} className={styles.field}>
      <label className={styles.label} htmlFor="code">
        Código do evento
      </label>
      <input
        id="code"
        name="code"
        className={styles.codeInput}
        maxLength={4}
        autoComplete="off"
        autoCapitalize="characters"
        inputMode="text"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        aria-describedby={state.error ? errorId : undefined}
      />
      <span className={styles.hint}>Sem QR? Digite as 4 letras da TV.</span>
      {state.error ? (
        <span id={errorId} className={styles.error}>
          {state.error}
        </span>
      ) : null}
      <div className={styles.spacer} />
      <button type="submit" className={styles.primary} disabled={!ready || pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
