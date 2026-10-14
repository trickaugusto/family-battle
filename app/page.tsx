import { CodeForm } from "./code-form";
import styles from "./entry.module.css";

/** Tela "/" — digitar o código do evento (passo "Código do evento"). */
export default function HomePage() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.wordmark}>FAMILY BATTLE</span>
        <div className={styles.progress} aria-hidden>
          <span className={`${styles.bar} ${styles.barOn}`} />
          <span className={styles.bar} />
          <span className={styles.bar} />
        </div>
      </header>

      <div className={styles.intro}>
        <span className={styles.kicker}>NATAL 2026</span>
        <h1 className={styles.title}>Bora pra batalha</h1>
        <p className={styles.subtitle}>Digite as 4 letras que aparecem na TV.</p>
      </div>

      <CodeForm />
    </main>
  );
}
