"use client";

import type { RosterPerson } from "./entry-flow";
import styles from "./entry.module.css";

export function NameStep({
  people,
  onPick,
}: {
  people: RosterPerson[];
  onPick: (person: RosterPerson) => void;
}) {
  return (
    <>
      <div className={styles.block}>
        <h1 className={styles.title}>Quem é você?</h1>
        <p className={styles.subtitle}>Toque no seu nome. A lista foi feita pelo organizador.</p>
      </div>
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
      <p className={styles.footerNote}>Não tá na lista? Pede pro organizador te adicionar.</p>
    </>
  );
}
