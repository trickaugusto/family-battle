"use client";
import { useState } from "react";
import { rerollAction } from "../../../../lib/server/actions/draw";
import type { DrawKind } from "../../../../lib/ui/draw-view";
import styles from "./sorteio.module.css";
export function RerollOptions({ code, busy, spin }: {
  code: string;
  busy: boolean;
  spin: (kind: DrawKind, fn: () => Promise<unknown>) => void;
}) {
  const [showOptions, setShowOptions] = useState(false);
  if (!showOptions) {
    return (
      <button
        type="button"
        className={styles.rerollTrigger}
        disabled={busy}
        onClick={() => setShowOptions(true)}
      >
        Rodar novamente
      </button>
    );
  }
  return (
    <>
      <div className={styles.rerollRow}>
        <button
          type="button"
          className={styles.reroll}
          disabled={busy}
          onClick={() => spin("dessert", () => rerollAction(code, { kind: "dessert" }))}
        >
          Trocar sobremesa
        </button>
        <button
          type="button"
          className={styles.reroll}
          disabled={busy}
          onClick={() => spin("ingredient", () => rerollAction(code, { kind: "ingredient" }))}
        >
          Trocar ingrediente
        </button>
      </div>
      <p className={styles.note}>
        1 re-roll: use na sobremesa ou no ingrediente. O descartado volta pro pool e não dá pra
        voltar atrás.
      </p>
    </>
  );
}
