"use client";

import { useState, useTransition } from "react";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { buttonState } from "../../../../lib/ui/button-state";
import { drawStatus } from "../../../../lib/ui/draw-view";
import { drawAction, rerollAction } from "../../../../lib/server/actions/draw";
import type { MyDraw } from "../../../../lib/server/draw/read";
import styles from "./sorteio.module.css";

export function DrawView({ code, draw }: { code: string; draw: MyDraw }) {
  const [pending, startTransition] = useTransition();
  const [active, setActive] = useState<string | null>(null);
  const status = drawStatus({
    hasDessert: draw.dessert !== null,
    hasIngredient: draw.ingredient !== null,
    rerollUsed: draw.rerollUsed,
  });

  function run(key: string, fn: () => Promise<unknown>): void {
    setActive(key);
    startTransition(() => void fn());
  }

  const recipe = draw.dessert?.recipeUrl ?? draw.dessert?.recipeText ?? null;

  function actionButton(
    key: string,
    className: string | undefined,
    idleLabel: string,
    fn: () => Promise<unknown>,
  ) {
    const state = buttonState({ pending: pending && active === key, idleLabel, disabled: pending });
    return (
      <button
        type="button"
        className={`${className} ${actionButtonClass}`}
        disabled={state.disabled}
        aria-busy={state.busy}
        onClick={() => run(key, fn)}
      >
        {state.label}
        {state.busy ? <ButtonSpinner /> : null}
      </button>
    );
  }

  return (
    <>
      {draw.dessert ? (
        <section className={styles.card}>
          <span className={styles.cardLabel}>VOCÊ VAI FAZER</span>
          <span className={styles.cardValue}>{draw.dessert.name}</span>
          {recipe ? <span className={styles.recipe}>Receita sugerida: {recipe}</span> : null}
        </section>
      ) : null}

      {draw.ingredient ? (
        <section className={styles.card}>
          <span className={styles.cardLabel}>INGREDIENTE SECRETO</span>
          <span className={styles.cardValue}>{draw.ingredient.name}</span>
        </section>
      ) : null}

      <div className={styles.stack}>
        {status.canDraw.includes("dessert")
          ? actionButton("draw-dessert", styles.primary, "Sortear a sobremesa", () =>
              drawAction(code, { kind: "dessert" }),
            )
          : null}
        {status.canDraw.includes("ingredient")
          ? actionButton("draw-ingredient", styles.primary, "Sortear o ingrediente", () =>
              drawAction(code, { kind: "ingredient" }),
            )
          : null}

        {status.canReroll ? (
          <>
            <div className={styles.rerollRow}>
              {actionButton("reroll-dessert", styles.reroll, "Trocar sobremesa", () =>
                rerollAction(code, { kind: "dessert" }),
              )}
              {actionButton("reroll-ingredient", styles.reroll, "Trocar ingrediente", () =>
                rerollAction(code, { kind: "ingredient" }),
              )}
            </div>
            <p className={styles.note}>
              1 re-roll: use na sobremesa ou no ingrediente. O descartado volta pro pool e não dá pra
              voltar atrás.
            </p>
          </>
        ) : null}

        {status.done ? <p className={styles.note}>Re-roll usado · essa é a definitiva.</p> : null}
      </div>
    </>
  );
}
