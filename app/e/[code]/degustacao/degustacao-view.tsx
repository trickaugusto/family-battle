"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { Skeleton } from "../../../_ui/skeleton";
import { saveRatingAction } from "../../../../lib/server/actions/battle";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useTasting } from "../../../../lib/realtime/hooks";
import type { TastingDish } from "../../../../lib/server/read/tasting";
import { tastingCta } from "./cta";
import { faithfulLabel, INGREDIENT_HINT } from "./labels";
import styles from "./degustacao.module.css";

type Scores = { tasty: number; looks: number; creative: number; faithful: number; guess: number };

const QUESTIONS = [
  { key: "tasty", label: "Quão gostoso está?", weight: "40%" },
  { key: "looks", label: "Quão bonito / bem apresentado?", weight: "15%" },
  { key: "creative", label: "Quão criativo / surpreendente?", weight: "15%" },
  { key: "faithful", label: "Parece com a sobremesa sorteada?", weight: "20%" },
] as const;

const EMPTY: Scores = { tasty: 0, looks: 0, creative: 0, faithful: 0, guess: 0 };

/** Nota ao vivo (escala 1–5), só quando as 4 perguntas estão preenchidas. */
function liveScore(s: Scores): string {
  if (!s.tasty || !s.looks || !s.creative || !s.faithful) return "—";
  const value = (40 * s.tasty + 15 * s.looks + 15 * s.creative + 20 * s.faithful) / 90;
  return value.toFixed(1).replace(".", ",");
}

function isDishComplete(s: Scores): boolean {
  return s.tasty > 0 && s.looks > 0 && s.creative > 0 && s.faithful > 0 && s.guess > 0;
}

export function DegustacaoView({ code, participantId }: { code: string; participantId: string }) {
  useEventChannel(code);
  const tasting = useTasting(code, participantId);
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, Scores>>({});
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const dishes = tasting.data?.dishes ?? [];
  const saved = useMemo(() => {
    const map: Record<string, Scores> = {};
    for (const r of tasting.data?.myRatings ?? []) {
      map[r.dishId] = { tasty: r.tasty, looks: r.looks, creative: r.creative, faithful: r.faithful, guess: r.ingredientGuess };
    }
    return map;
  }, [tasting.data]);

  // Enquanto não há dado da pessoa atual (primeira carga ou troca de pessoa),
  // mostra skeleton — nunca o cache de outra pessoa.
  if (tasting.isPending) {
    return (
      <main className={styles.screen}>
        <Skeleton variant="line" width="55%" height="20px" />
        <Skeleton variant="card" />
        <Skeleton variant="line" count={4} />
      </main>
    );
  }
  if (dishes.length === 0) return <main className={styles.screen}><p className={styles.closed}>Nenhum prato pra avaliar.</p></main>;

  const dish = dishes[index]!;
  const scores = drafts[dish.dishId] ?? saved[dish.dishId] ?? EMPTY;
  const completedIds = new Set(
    dishes.filter((d) => isDishComplete(drafts[d.dishId] ?? saved[d.dishId] ?? EMPTY)).map((d) => d.dishId),
  );
  const allDone = dishes.every((d) => completedIds.has(d.dishId));
  const isLast = index === dishes.length - 1;
  // Todas as notas já GRAVADAS (não só rascunho) = questionário enviado.
  const allSaved = dishes.length > 0 && dishes.every((d) => isDishComplete(saved[d.dishId] ?? EMPTY));

  if (allSaved) {
    return (
      <main className={styles.screen}>
        <div className={styles.doneCircle}>+20</div>
        <h1 className={styles.doneTitle}>Notas enviadas</h1>
        <p className={styles.doneSub}>
          Você ganhou 20 moedas por responder. Quando todo mundo terminar, abrem as apostas da
          classificatória. Os acertos do ingrediente (+10 cada) caem juntos na revelação dos finalistas.
        </p>
        <Link href={`/e/${code}`} className={`${styles.cta} ${styles.ctaLink}`}>
          Voltar ao início
        </Link>
      </main>
    );
  }

  const setScore = (field: keyof Scores, value: number): void => {
    setDrafts((prev) => ({ ...prev, [dish.dishId]: { ...scores, [field]: value } }));
  };

  const submit = (): void => {
    setError(null);
    startTransition(async () => {
      const result = await saveRatingAction(code, {
        dishId: dish.dishId,
        tasty: scores.tasty,
        looks: scores.looks,
        creative: scores.creative,
        faithful: scores.faithful,
        ingredientGuess: scores.guess,
      });
      if (!result.ok) {
        setError("Não deu pra salvar a nota. Tente de novo.");
        return;
      }
      void tasting.refetch();
      if (!isLast) setIndex(index + 1);
    });
  };

  const cta = tastingCta({
    pending,
    isLast,
    allDone,
    dishComplete: isDishComplete(scores),
  });

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.kicker}>DEGUSTAÇÃO · NOTAS</span>
        <span className={styles.secret}>🔒 Voto secreto</span>
      </header>

      <nav className={styles.nav} aria-label="Pratos">
        {dishes.map((d, i) => (
          <button
            key={d.dishId}
            type="button"
            className={`${styles.navBtn} ${i === index ? styles.navCurrent : ""} ${completedIds.has(d.dishId) ? styles.navDone : ""}`}
            aria-label={`Prato ${d.tastingNumber ?? i + 1}`}
            onClick={() => setIndex(i)}
          >
            {d.tastingNumber ?? i + 1}
            {completedIds.has(d.dishId) ? <span className={styles.navCheck}>✓</span> : null}
          </button>
        ))}
      </nav>

      <DishHeader dish={dish} pos={index + 1} total={dishes.length} score={liveScore(scores)} />

      {QUESTIONS.map((q) => {
        const label = q.key === "faithful" ? faithfulLabel(dish.dessertName) : q.label;
        return (
        <section key={q.key} className={styles.question}>
          <div className={styles.qRow}>
            <span className={styles.qLabel}>{label}</span>
            <span className={styles.qWeight}>peso {q.weight}</span>
          </div>
          <div className={styles.scale}>
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                aria-label={`${label} nota ${v}`}
                className={`${styles.scaleBtn} ${scores[q.key] === v ? styles.scaleSelected : ""}`}
                onClick={() => setScore(q.key, v)}
              >
                {v}
              </button>
            ))}
          </div>
        </section>
        );
      })}

      <section className={styles.question}>
        <div className={styles.qRow}>
          <span className={styles.qLabel}>Qual foi o ingrediente secreto?</span>
          <span className={styles.qWeight}>{INGREDIENT_HINT}</span>
        </div>
        <div className={styles.guessGrid}>
          {dish.options.map((o) => (
            <button
              key={o.position}
              type="button"
              className={`${styles.guessBtn} ${scores.guess === o.position ? styles.guessSelected : ""}`}
              onClick={() => setScore("guess", o.position)}
            >
              {o.name}
            </button>
          ))}
        </div>
      </section>

      {error ? <p className={styles.error}>{error}</p> : null}

      <button
        type="button"
        className={`${styles.cta} ${actionButtonClass}`}
        disabled={cta.disabled}
        aria-busy={cta.busy}
        onClick={submit}
      >
        {cta.label}
        {cta.busy ? <ButtonSpinner /> : null}
      </button>
      <Link href={`/e/${code}`} className={styles.back}>
        Voltar ao início
      </Link>
    </main>
  );
}

function DishHeader({ dish, pos, total, score }: { dish: TastingDish; pos: number; total: number; score: string }) {
  return (
    <>
      {dish.photoUrl ? (
        <img className={styles.dishPhoto} src={dish.photoUrl} alt={dish.dessertName ?? `Prato ${dish.tastingNumber ?? pos}`} />
      ) : null}
      <div className={styles.dishHeader}>
        <div>
          <span className={styles.dishPos}>
            Prato {pos} de {total}
          </span>
          <span className={styles.dishNumber}>#{dish.tastingNumber ?? pos}</span>
          <span className={styles.dessertName}>{dish.dessertName ?? ""}</span>
        </div>
        <div className={styles.scoreBox}>
          <span className={styles.scoreLabel}>Sua nota</span>
          <span className={styles.scoreValue}>{score}</span>
        </div>
      </div>
    </>
  );
}
