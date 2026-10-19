"use client";

import { Skeleton } from "../../../../_ui/skeleton";
import { useClosing, useReveal } from "../../../../../lib/realtime/hooks";
import { revealView } from "../../../../../lib/ui/reveal-view";
import { finalistCards, finalistsHeadline, potLines } from "../../../../../lib/ui/tv/finalists-view";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import styles from "./finalists.module.css";

/**
 * Cena `finalists` da TV (fim da classificatória). Revelação é cena **limpa**:
 * sem faixa prata nem carrossel ouro (o shell esconde o chrome aqui). Os
 * sub-passos vêm de `revealView("qualif_revealed", revealStep)`; no suspense
 * (step 0) o número e a nota dos finalistas nem são renderizados — a TV é uma
 * tela só, então o dado não pode sair adiantado no HTML.
 */
export default function FinalistsScene({ code, identity, revealStep }: TvSceneProps) {
  const reveal = useReveal(code, identity);
  const closing = useClosing(code, identity);

  if (reveal.isPending) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" width="100%" height="420px" />
      </div>
    );
  }

  const step = reveal.data?.revealStep ?? revealStep;
  const view = revealView("qualif_revealed", step);
  const cards = finalistCards(reveal.data?.results ?? [], step);
  const pot = closing.data?.pot ?? null;

  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <div className={styles.brand}>FAMILY BATTLE</div>
        <div className={styles.pot}>
          {potLines(pot).map((line, i) => (
            <span key={i} className={styles.potLine} data-slot={i}>
              {line}
            </span>
          ))}
        </div>
      </header>

      <div className={styles.title}>
        <div className={styles.kicker}>FIM DA CLASSIFICATÓRIA</div>
        <h1 className={styles.headline}>{finalistsHeadline(step)}</h1>
      </div>

      <div className={styles.cards}>
        {cards.map((card, i) => {
          const revealed = card.number !== null;
          return (
            <div key={i} className={revealed ? styles.cardOn : styles.cardOff}>
              <div className={styles.cardLabel}>{card.label}</div>
              <div className={styles.cardNumber}>{revealed ? `#${card.number}` : "?"}</div>
              <div className={styles.cardScore}>{card.score}</div>
            </div>
          );
        })}
      </div>

      {view?.isLast ? (
        <footer className={styles.paid}>
          <div className={styles.paidTitle}>APOSTAS DA CLASSIFICATÓRIA PAGAS</div>
          <div className={styles.paidNext}>Próximo: voto da final, depois as apostas</div>
        </footer>
      ) : null}
    </div>
  );
}
