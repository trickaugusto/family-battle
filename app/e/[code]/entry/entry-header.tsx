import styles from "./entry.module.css";

/** Marca "FAMILY BATTLE" + as 3 barras de progresso da entrada. */
export function EntryHeader({ litBars }: { litBars: number }) {
  return (
    <header className={styles.header}>
      <span className={styles.wordmark}>FAMILY BATTLE</span>
      <div className={styles.progress} aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={`${styles.bar} ${i <= litBars ? styles.barOn : ""}`} />
        ))}
      </div>
    </header>
  );
}
