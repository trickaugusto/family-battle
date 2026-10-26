"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { buttonState } from "../../../../lib/ui/button-state";
import { drawStatus, type DrawKind } from "../../../../lib/ui/draw-view";
import { drawAction } from "../../../../lib/server/actions/draw";
import type { MyDraw, PoolNames } from "../../../../lib/server/draw/read";
import { RerollOptions } from "./reroll-options";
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
  const busy = pending || rolling !== null;
  /** 1 botão sorteia o que falta (os dois na 1ª vez) dentro de uma única roleta. */
  function drawAll(): void {
    const kinds = status.canDraw;
    const first = kinds[0] ?? "dessert";
    spin(first, async () => {
      for (const kind of kinds) {
        await drawAction(code, { kind });
      }
    });
  }
  const drawLabel = status.needsBothDraw
    ? "Sortear sobremesa e ingrediente"
    : "Sortear o que falta";
  const drawButton = buttonState({ pending: busy, idleLabel: drawLabel });
  const recipe = draw.dessert?.recipeUrl ?? draw.dessert?.recipeText ?? null;
  return (
    <>
      {rolling ? (
        <section className={`${styles.card} ${styles.rolling}`}>
          <span className={styles.cardLabel}>SORTEANDO…</span>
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
        {status.canDraw.length > 0 ? (
          <button
            type="button"
            className={`${styles.primary} ${actionButtonClass}`}
            disabled={drawButton.disabled}
            aria-busy={drawButton.busy}
            onClick={drawAll}
          >
            {drawButton.label}
            {drawButton.busy ? <ButtonSpinner /> : null}
          </button>
        ) : null}
        {status.canFinish && !busy ? (
          <Link href={`/e/${code}`} className={`${styles.primary} ${styles.finish}`}>
            Pronto, voltar ao início
          </Link>
        ) : null}
        {status.canReroll ? <RerollOptions code={code} busy={busy} spin={spin} /> : null}
        {status.done ? <p className={styles.note}>Re-roll usado · essa é a definitiva.</p> : null}
      </div>
    </>
  );
}
