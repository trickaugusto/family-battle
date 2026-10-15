import type { DrawProgress as Progress } from "../../../../lib/server/read/draw-progress";
import styles from "./admin.module.css";

/**
 * Andamento do sorteio pro organizador acompanhar: quantos já fecharam os dois
 * sorteios e, por cozinheiro, o que ele vai fazer e o que ainda falta.
 */
export function DrawProgress({ progress }: { progress: Progress }) {
  return (
    <section className={styles.stepCard}>
      <div className={styles.statusRow}>
        <span className={styles.statusLabel}>Já sortearam</span>
        <span className={styles.statusMetric}>
          {progress.done} de {progress.total}
        </span>
      </div>

      <ul className={styles.drawList}>
        {progress.cooks.map((c) => (
          <li key={c.participantId} className={styles.drawRow}>
            <span className={styles.drawName}>{c.name}</span>
            <span className={c.complete ? styles.drawDone : styles.drawPending}>
              {c.dessert ? c.dessert : "sobremesa —"}
              {" · "}
              {c.ingredient ? c.ingredient : "ingrediente —"}
            </span>
          </li>
        ))}
      </ul>

      {progress.total === 0 ? (
        <p className={styles.statusLabel}>Nenhum cozinheiro pago ainda.</p>
      ) : null}
    </section>
  );
}
