"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import { saveFinalVoteAction } from "../../../../lib/server/actions/battle";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { FinalSkeleton } from "./final-skeleton";
import { finalCtaState } from "../../../../lib/ui/final-cta";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useMe, useReveal } from "../../../../lib/realtime/hooks";
import styles from "./final.module.css";

export function FinalView({ code, participantId }: { code: string; participantId: string }) {
  useEventChannel(code);
  const reveal = useReveal(code, participantId);
  const me = useMe(code, participantId);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const phase = reveal.data?.phase;
  const finalists = (reveal.data?.results ?? [])
    .filter((r) => r.stage === "qualif" && (r.rank === 1 || r.rank === 2))
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const myVote = me.data?.finalVoteDishId ?? null;

  // Espera reveal + meu estado (voto/finalista) da pessoa atual antes de
  // renderizar, pra uma troca de pessoa nunca mostrar o voto de outra. Mesmo
  // skeleton do loading.tsx da rota, pra não trocar de forma na transição.
  if (reveal.isPending || me.isPending) {
    return <FinalSkeleton />;
  }

  if (phase === "final_betting") {
    return (
      <main className={styles.screen}>
        <span className={styles.kickerPink}>GRANDE FINAL · APOSTAS</span>
        <p className={styles.note}>As apostas da final estão abertas.</p>
        <Link href={`/e/${code}/apostas`} className={styles.cta}>
          Ir pras apostas
        </Link>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  if (phase === "grand_reveal" || phase === "auction" || phase === "closed") {
    const champion = (reveal.data?.results ?? []).find((r) => r.stage === "final" && r.rank === 1);
    return (
      <main className={styles.screen}>
        <span className={styles.kickerLime}>GRANDE REVELAÇÃO</span>
        {champion ? (
          <>
            <h1 className={styles.bigTitle}>O campeão é o #{champion.dishNumber ?? "?"}!</h1>
            <p className={styles.note}>Veja o pódio, os pagamentos e quem fez cada prato com o organizador.</p>
          </>
        ) : (
          <>
            <h1 className={styles.bigTitle}>E o campeão é…</h1>
            <p className={styles.note}>Aguarde o organizador revelar.</p>
          </>
        )}
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  if (phase !== "final_voting") {
    return (
      <main className={styles.screen}>
        <p className={styles.note}>A final ainda não começou.</p>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  if (me.data?.isFinalist) {
    return (
      <main className={styles.screen}>
        <span className={styles.kickerPink}>GRANDE FINAL · VOTO</span>
        <h1 className={styles.title}>Você está na final!</h1>
        <p className={styles.note}>Finalistas não votam nem apostam na final. Deixa com a família.</p>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  if (myVote) {
    const num = finalists.find((f) => f.dishId === myVote)?.dishNumber;
    return (
      <main className={styles.screen}>
        <span className={styles.kickerLime}>VOTO REGISTRADO</span>
        <span className={styles.votedNumber}>#{num ?? "?"}</span>
        <p className={styles.note}>
          Quando todo mundo votar, abrem as apostas da final: Duelo e Lavada ou apertada.
        </p>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  const choice = selected;
  const cta = finalCtaState({ pending, hasChoice: Boolean(choice) });
  const submit = (): void => {
    if (!choice) return;
    setError(null);
    startTransition(async () => {
      const result = await saveFinalVoteAction(code, { dishId: choice });
      if (!result.ok) {
        setError("Não deu pra registrar o voto.");
        return;
      }
      void me.refetch();
    });
  };

  return (
    <main className={styles.screen}>
      <span className={styles.kickerPink}>GRANDE FINAL · VOTO</span>
      <h1 className={styles.title}>Qual dos dois você prefere?</h1>
      <p className={styles.note}>Sem nova degustação. A nota da classificatória não conta aqui.</p>
      <div className={styles.choices}>
        {finalists.map((f) => (
          <button
            key={f.dishId}
            type="button"
            className={`${styles.choice} ${selected === f.dishId ? styles.choiceSelected : ""}`}
            onClick={() => setSelected(f.dishId)}
          >
            {/* A foto ajuda quem não decorou os números (a TV mostra a mesma). */}
            {f.photoUrl ? <img className={styles.choicePhoto} src={f.photoUrl} alt="" /> : null}
            <span>#{f.dishNumber ?? "?"}</span>
          </button>
        ))}
      </div>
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
      <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
    </main>
  );
}
