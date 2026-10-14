"use client";

import type { RosterPerson } from "./entry-flow";
import styles from "./entry.module.css";

export function NameStep({
  people,
  onPick,
  onSignup,
}: {
  people: RosterPerson[];
  onPick: (person: RosterPerson) => void;
  onSignup: () => void;
}) {
  return (
    <>
      <div className={styles.block}>
        <h1 className={styles.title}>Quem é você?</h1>
        <p className={styles.subtitle}>Primeira vez? Cadastre-se. Já entrou antes? Toque no seu nome.</p>
      </div>

      <button type="button" className={styles.signupLink} onClick={onSignup}>
        Primeira vez? Cadastre-se
      </button>

      {people.length > 0 ? <p className={styles.rosterTitle}>Já se cadastrou? Toque no seu nome</p> : null}

      <div className={styles.nameGrid}>
        {people.map((p) => (
          <button
            key={p.participantId}
            type="button"
            className={styles.nameButton}
            onClick={() => onPick(p)}
          >
            <span>{p.name}</span>
            {p.hasPin ? <span className={styles.joinedTag}>JÁ ENTROU</span> : null}
          </button>
        ))}
      </div>
    </>
  );
}
