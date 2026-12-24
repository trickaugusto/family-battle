"use client";

import { useState, useTransition } from "react";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { PhotoInput } from "../../../_ui/photo-input";
import { Skeleton } from "../../../_ui/skeleton";
import { setCheckinAction } from "../../../../lib/server/actions/battle";
import { useCheckinDishes } from "../../../../lib/realtime/hooks";
import { DishThumb } from "./dish-thumb";
import styles from "./admin.module.css";

/** Qual botão está no ar: o prato e qual das duas ações. */
type Busy = { dishId: string; action: "confirm" | "absent" } | null;

/**
 * Lista de pratos do check-in: o organizador confirma ou marca ausente e, se o
 * cozinheiro não mandou (ou mandou ruim), tira/troca a foto do prato ali mesmo.
 */
export function CheckinList({ code, identity }: { code: string; identity: string }) {
  const checkin = useCheckinDishes(code, identity);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<Busy>(null);
  const dishes = checkin.data?.dishes ?? [];

  const set = (
    dishId: string,
    status: "confirmed" | "absent" | "pending",
    action: "confirm" | "absent",
  ): void => {
    setBusy({ dishId, action });
    startTransition(async () => {
      await setCheckinAction(code, { dishId, status });
      await checkin.refetch();
      setBusy(null);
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
      <p className={styles.tastingHint}>
        Confirmou todo mundo? Sorteie a numeração: o check-in fecha e aparece a mesa com qual número
        vai em qual prato.
      </p>
      {dishes.map((d) => {
        const confirmBusy = pending && busy?.dishId === d.dishId && busy.action === "confirm";
        const absentBusy = pending && busy?.dishId === d.dishId && busy.action === "absent";
        return (
          <div key={d.dishId} className={styles.checkinItem}>
            <div className={styles.checkinRow}>
              <DishThumb url={d.photoUrl} alt={`Foto de ${d.dessertName}`} />
              <span className={styles.checkinName}>
                {d.cookName}
                <small>{d.dessertName}</small>
              </span>
              <span className={styles.checkinActions}>
                <button
                  type="button"
                  disabled={pending}
                  aria-busy={confirmBusy}
                  className={`${d.checkin === "confirmed" ? styles.checkinOn : styles.checkinOff} ${actionButtonClass}`}
                  onClick={() =>
                    set(d.dishId, d.checkin === "confirmed" ? "pending" : "confirmed", "confirm")
                  }
                >
                  {d.checkin === "confirmed" ? "Chegou ✓" : "Confirmar"}
                  {confirmBusy ? <ButtonSpinner /> : null}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  aria-busy={absentBusy}
                  className={`${d.checkin === "absent" ? styles.checkinAbsentOn : styles.checkinOff} ${actionButtonClass}`}
                  onClick={() =>
                    set(d.dishId, d.checkin === "absent" ? "pending" : "absent", "absent")
                  }
                >
                  Ausente
                  {absentBusy ? <ButtonSpinner /> : null}
                </button>
              </span>
            </div>
            {/* O organizador fotografa o prato quando o cozinheiro não conseguiu. */}
            <PhotoInput
              code={code}
              kind="dish"
              targetId={d.dishId}
              currentUrl={d.photoUrl}
              showThumb={false}
            />
          </div>
        );
      })}
    </div>
  );
}
