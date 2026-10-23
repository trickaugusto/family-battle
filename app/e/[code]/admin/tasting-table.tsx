"use client";

import { Skeleton } from "../../../_ui/skeleton";
import { useCheckinDishes } from "../../../../lib/realtime/hooks";
import { tastingTable } from "../../../../lib/ui/tasting-table";
import styles from "./admin.module.css";

/**
 * "Mesa da degustação": qual número vai na frente de qual prato. Só o
 * organizador vê (a leitura é do painel); os participantes provam às cegas.
 */
export function TastingTable({ code, identity }: { code: string; identity: string }) {
  const checkin = useCheckinDishes(code, identity);
  if (checkin.isPending) return <Skeleton variant="line" count={3} />;

  const rows = tastingTable(checkin.data?.dishes ?? []);
  if (rows.length === 0) return <p className={styles.statusLabel}>Os números ainda não saíram.</p>;

  return (
    <div className={styles.tastingTable}>
      <p className={styles.tastingHint}>
        Mesa da degustação · só você vê. Ponha cada número na frente do prato.
      </p>
      {rows.map((r) => (
        <div key={r.dishId} className={styles.tastingRow}>
          <span className={styles.tastingNumber}>{r.number}</span>
          {r.photoUrl ? (
            <img className={styles.tastingPhoto} src={r.photoUrl} alt={`Foto de ${r.dessertName}`} />
          ) : (
            <span className={styles.tastingPhotoEmpty} aria-hidden="true">sem foto</span>
          )}
          <span className={styles.checkinName}>
            {r.dessertName}
            <small>de {r.cookName}</small>
          </span>
        </div>
      ))}
    </div>
  );
}
