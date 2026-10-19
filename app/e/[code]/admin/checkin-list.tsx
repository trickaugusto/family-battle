"use client";

import { useTransition } from "react";

import { Skeleton } from "../../../_ui/skeleton";
import { setCheckinAction } from "../../../../lib/server/actions/battle";
import { useCheckinDishes } from "../../../../lib/realtime/hooks";
import styles from "./admin.module.css";

/** Lista de pratos do check-in: o organizador confirma ou marca ausente. */
export function CheckinList({ code, identity }: { code: string; identity: string }) {
  const checkin = useCheckinDishes(code, identity);
  const [pending, startTransition] = useTransition();
  const dishes = checkin.data?.dishes ?? [];

  const set = (dishId: string, status: "confirmed" | "absent" | "pending"): void => {
    startTransition(async () => {
      await setCheckinAction(code, { dishId, status });
      void checkin.refetch();
    });
  };

  // Segura a lista até o dado chegar, pra não piscar "Nenhum prato"/"0 de N".
  if (checkin.isPending) {
    return <Skeleton variant="line" count={3} />;
  }

  if (dishes.length === 0) {
    return <p className={styles.statusLabel}>Nenhum prato cadastrado ainda.</p>;
  }

  const confirmed = dishes.filter((d) => d.checkin === "confirmed").length;

  return (
    <div className={styles.checkinList}>
      <p className={styles.statusLabel}>
        {confirmed} de {dishes.length} confirmados
      </p>
      {dishes.map((d) => (
        <div key={d.dishId} className={styles.checkinRow}>
          <span className={styles.checkinName}>
            {d.cookName}
            <small>{d.dessertName}</small>
          </span>
          <span className={styles.checkinActions}>
            <button
              type="button"
              disabled={pending}
              className={d.checkin === "confirmed" ? styles.checkinOn : styles.checkinOff}
              onClick={() => set(d.dishId, d.checkin === "confirmed" ? "pending" : "confirmed")}
            >
              {d.checkin === "confirmed" ? "Chegou ✓" : "Confirmar"}
            </button>
            <button
              type="button"
              disabled={pending}
              className={d.checkin === "absent" ? styles.checkinAbsentOn : styles.checkinOff}
              onClick={() => set(d.dishId, d.checkin === "absent" ? "pending" : "absent")}
            >
              Ausente
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}
