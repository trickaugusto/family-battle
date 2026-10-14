"use client";

import { useTransition } from "react";

import { drawStatus } from "../../../../lib/ui/draw-view";
import { drawAction, rerollAction } from "../../../../lib/server/actions/draw";
import type { MyDraw } from "../../../../lib/server/draw/read";
import styles from "./sorteio.module.css";

export function DrawView({ code, draw }: { code: string; draw: MyDraw }) {
  const [pending, startTransition] = useTransition();
  const status = drawStatus({
    hasDessert: draw.dessert !== null,
    hasIngredient: draw.ingredient !== null,
    rerollUsed: draw.rerollUsed,
  });

  function run(fn: () => Promise<unknown>): void {
    startTransition(() => void fn());
  }

  const recipe = draw.dessert?.recipeUrl ?? draw.dessert?.recipeText ?? null;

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
        {status.canDraw.includes("dessert") ? (
          <button
            type="button"
            className={styles.primary}
            disabled={pending}
            onClick={() => run(() => drawAction(code, { kind: "dessert" }))}
          >
            Sortear a sobremesa
          </button>
        ) : null}
        {status.canDraw.includes("ingredient") ? (
          <button
            type="button"
            className={styles.primary}
            disabled={pending}
            onClick={() => run(() => drawAction(code, { kind: "ingredient" }))}
          >
            Sortear o ingrediente
          </button>
        ) : null}

        {status.canReroll ? (
          <>
            <div className={styles.rerollRow}>
              <button
                type="button"
                className={styles.reroll}
                disabled={pending}
                onClick={() => run(() => rerollAction(code, { kind: "dessert" }))}
              >
                Trocar sobremesa
              </button>
              <button
                type="button"
                className={styles.reroll}
                disabled={pending}
                onClick={() => run(() => rerollAction(code, { kind: "ingredient" }))}
              >
                Trocar ingrediente
              </button>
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
