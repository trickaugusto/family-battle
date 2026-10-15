"use client";

import { useTransition } from "react";

import { drawStatus } from "../../../../lib/ui/draw-view";
import { drawAction } from "../../../../lib/server/actions/draw";
import type { MyDraw } from "../../../../lib/server/draw/read";
import { RerollOptions } from "./reroll-options";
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

  function drawAll(): void {
    const kinds = status.canDraw;
    run(async () => {
      for (const kind of kinds) {
        await drawAction(code, { kind });
      }
    });
  }

  const drawLabel = status.needsBothDraw
    ? "Sortear sobremesa e ingrediente"
    : "Sortear o que falta";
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
        {status.canDraw.length > 0 ? (
          <button type="button" className={styles.primary} disabled={pending} onClick={drawAll}>
            {drawLabel}
          </button>
        ) : null}

        {status.canReroll ? <RerollOptions code={code} pending={pending} run={run} /> : null}

        {status.done ? <p className={styles.note}>Re-roll usado · essa é a definitiva.</p> : null}
      </div>
    </>
  );
}
