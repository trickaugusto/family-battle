"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { drawStatus, type DrawKind } from "../../../../lib/ui/draw-view";
import { drawAction, rerollAction } from "../../../../lib/server/actions/draw";
import type { MyDraw } from "../../../../lib/server/draw/read";
import type { PoolNames } from "../../../../lib/server/draw/read";
import styles from "./sorteio.module.css";

/** Duração da "roleta" de suspense antes de revelar o item sorteado. */
const ROLL_MS = 1600;
const TICK_MS = 70;

export function DrawView({ code, draw, pool }: { code: string; draw: MyDraw; pool: PoolNames }) {
  const [pending, startTransition] = useTransition();
  const [rolling, setRolling] = useState<DrawKind | null>(null);
  const [ticker, setTicker] = useState("");
  const timers = useRef<{ interval?: ReturnType<typeof setInterval>; stop?: ReturnType<typeof setTimeout> }>({});

  const status = drawStatus({
    hasDessert: draw.dessert !== null,
    hasIngredient: draw.ingredient !== null,
    rerollUsed: draw.rerollUsed,
  });

  useEffect(() => {
    return () => {
      if (timers.current.interval) clearInterval(timers.current.interval);
      if (timers.current.stop) clearTimeout(timers.current.stop);
    };
  }, []);

  /** Roda a roleta visual e, ao fim, dispara a ação do servidor (que revela o real). */
  function spin(kind: DrawKind, fn: () => Promise<unknown>): void {
    const names = kind === "dessert" ? pool.desserts : pool.ingredients;
    if (names.length === 0) {
      // Sem nomes pra animar: age direto.
      startTransition(() => void fn());
      return;
    }
    setRolling(kind);
    timers.current.interval = setInterval(() => {
      setTicker(names[Math.floor(Math.random() * names.length)] ?? "");
    }, TICK_MS);
    timers.current.stop = setTimeout(() => {
      if (timers.current.interval) clearInterval(timers.current.interval);
      setRolling(null);
      startTransition(() => void fn());
    }, ROLL_MS);
  }

  const recipe = draw.dessert?.recipeUrl ?? draw.dessert?.recipeText ?? null;
  const busy = pending || rolling !== null;

  return (
    <>
      {rolling ? (
        <section className={`${styles.card} ${styles.rolling}`}>
          <span className={styles.cardLabel}>
            {rolling === "dessert" ? "SORTEANDO A SOBREMESA…" : "SORTEANDO O INGREDIENTE…"}
          </span>
          <span className={`${styles.cardValue} ${styles.ticker}`}>{ticker || "•••"}</span>
        </section>
      ) : null}

      {!rolling && draw.dessert ? (
        <section className={`${styles.card} ${styles.reveal}`}>
          <span className={styles.cardLabel}>VOCÊ VAI FAZER</span>
          <span className={styles.cardValue}>{draw.dessert.name}</span>
          {recipe ? <span className={styles.recipe}>Receita sugerida: {recipe}</span> : null}
        </section>
      ) : null}

      {!rolling && draw.ingredient ? (
        <section className={`${styles.card} ${styles.reveal}`}>
          <span className={styles.cardLabel}>INGREDIENTE SECRETO</span>
          <span className={styles.cardValue}>{draw.ingredient.name}</span>
        </section>
      ) : null}

      <div className={styles.stack}>
        {status.canDraw.includes("dessert") ? (
          <button
            type="button"
            className={styles.primary}
            disabled={busy}
            onClick={() => spin("dessert", () => drawAction(code, { kind: "dessert" }))}
          >
            Sortear a sobremesa
          </button>
        ) : null}
        {status.canDraw.includes("ingredient") ? (
          <button
            type="button"
            className={styles.primary}
            disabled={busy}
            onClick={() => spin("ingredient", () => drawAction(code, { kind: "ingredient" }))}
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
        ) : null}

        {status.done ? <p className={styles.note}>Re-roll usado · essa é a definitiva.</p> : null}
      </div>
    </>
  );
}
