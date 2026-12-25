"use client";

import { Skeleton } from "../../../_ui/skeleton";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useCheckinDishes } from "../../../../lib/realtime/hooks";
import { dishPhotoProgress } from "../../../../lib/ui/dish-photos-view";
import { DishThumb } from "./dish-thumb";
import styles from "./admin.module.css";

/**
 * Fotos dos pratos no sorteio fechado (véspera): o organizador acompanha quem
 * já mandou e cobra quem falta. Lê a mesma lista do check-in; o aviso da foto
 * (`votes`) recarrega a lista sozinho.
 */
export function DishPhotosCard({ code, identity }: { code: string; identity: string }) {
  useEventChannel(code);
  const checkin = useCheckinDishes(code, identity);

  if (checkin.isPending) {
    return (
      <section className={styles.stepCard}>
        <Skeleton variant="line" count={3} />
      </section>
    );
  }

  const progress = dishPhotoProgress(checkin.data?.dishes ?? []);

  return (
    <section className={styles.stepCard}>
      <div className={styles.statusRow}>
        <span className={styles.statusLabel}>Fotos dos pratos</span>
        <span className={styles.statusMetric}>
          {progress.sent} de {progress.total}
        </span>
      </div>
      <ul className={styles.dishPhotoList}>
        {progress.rows.map((d) => (
          <li key={d.dishId} className={styles.dishPhotoRow}>
            <DishThumb url={d.photoUrl} alt={`Foto de ${d.dessertName}`} />
            <span className={styles.checkinName}>
              {d.cookName}
              <small>{d.dessertName}</small>
            </span>
            <span
              className={d.photoUrl ? styles.dishPhotoOk : styles.dishPhotoMissing}
              role="img"
              aria-label={d.photoUrl ? "mandou a foto" : "falta a foto"}
            >
              {d.photoUrl ? "✓" : "!"}
            </span>
          </li>
        ))}
      </ul>
      {progress.total === 0 ? <p className={styles.statusLabel}>Nenhum prato ainda.</p> : null}
    </section>
  );
}
