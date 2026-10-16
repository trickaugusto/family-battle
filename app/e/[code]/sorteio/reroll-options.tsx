"use client";
import { useState } from "react";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { buttonState } from "../../../../lib/ui/button-state";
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
        className={`${styles.rerollTrigger} ${actionButtonClass}`}
        disabled={busy}
        onClick={() => setShowOptions(true)}
      >
        Rodar novamente
      </button>
    );
  }
  const dessert = buttonState({ pending: busy, idleLabel: "Trocar sobremesa" });
  const ingredient = buttonState({ pending: busy, idleLabel: "Trocar ingrediente" });
  return (
    <>
      <div className={styles.rerollRow}>
        <button
          type="button"
          className={`${styles.reroll} ${actionButtonClass}`}
          disabled={dessert.disabled}
          aria-busy={dessert.busy}
          onClick={() => spin("dessert", () => rerollAction(code, { kind: "dessert" }))}
        >
          {dessert.label}
          {dessert.busy ? <ButtonSpinner /> : null}
        </button>
        <button
          type="button"
          className={`${styles.reroll} ${actionButtonClass}`}
          disabled={ingredient.disabled}
          aria-busy={ingredient.busy}
          onClick={() => spin("ingredient", () => rerollAction(code, { kind: "ingredient" }))}
        >
          {ingredient.label}
          {ingredient.busy ? <ButtonSpinner /> : null}
        </button>
      </div>
      <p className={styles.note}>
        1 re-roll: use na sobremesa ou no ingrediente. O descartado volta pro pool e não dá pra
        voltar atrás.
      </p>
    </>
  );
}
