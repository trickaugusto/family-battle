"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { Skeleton } from "../../../../_ui/skeleton";
import { useClosing, useReveal } from "../../../../../lib/realtime/hooks";
import { revealView } from "../../../../../lib/ui/reveal-view";
import type { FinalistCard } from "../../../../../lib/ui/tv/finalists-view";
import { finalistCards, finalistsHeadline, potLines } from "../../../../../lib/ui/tv/finalists-view";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import { RevealConfetti } from "./reveal-confetti";
import styles from "./finalists.module.css";

/**
 * Cena `finalists` da TV (fim da classificatória). Revelação é cena **limpa**:
 * sem faixa prata nem carrossel ouro (o shell esconde o chrome aqui). Os
 * sub-passos vêm de `revealView("qualif_revealed", revealStep)`; no suspense
 * (step 0) o número e a nota dos finalistas nem são renderizados — a TV é uma
 * tela só, então o dado não pode sair adiantado no HTML.
 *
 * Drama (mesma pegada do "VENDIDO!" do leilão): ao entrar, o título pulsa no
 * suspense; ao revelar, os cartões acendem **um de cada vez** (stagger) crescendo,
 * e no instante da revelação sobe uma chuva de confete determinística. Tudo
 * respeita `prefers-reduced-motion` (troca seca, sem movimento).
 */
export default function FinalistsScene({ code, identity, revealStep }: TvSceneProps) {
  const reveal = useReveal(code, identity);
  const closing = useClosing(code, identity);
  const reduce = useReducedMotion() ?? false;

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
  const revealed = step >= 1;

  return (
    <div className={styles.screen}>
      {revealed ? <RevealConfetti trigger={step} reduce={reduce} /> : null}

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
        <motion.h1
          key={revealed ? "revealed" : "suspense"}
          className={styles.headline}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
          animate={
            reduce
              ? { opacity: 1 }
              : revealed
                ? { opacity: 1, scale: 1 }
                : { opacity: 1, scale: [1, 1.04, 1] }
          }
          transition={
            reduce
              ? { duration: 0.3 }
              : revealed
                ? { type: "spring", stiffness: 320, damping: 20 }
                : { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
          }
        >
          {finalistsHeadline(step)}
        </motion.h1>
      </div>

      <div className={styles.cards}>
        {cards.map((card, i) => (
          <FinalistCardView key={i} card={card} index={i} reduce={reduce} />
        ))}
      </div>

      <AnimatePresence>
        {view?.isLast ? (
          <motion.footer
            className={styles.paid}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.3 : 0.4 }}
          >
            <div className={styles.paidTitle}>APOSTAS DA CLASSIFICATÓRIA PAGAS</div>
            <div className={styles.paidNext}>Próximo: voto da final, depois as apostas</div>
          </motion.footer>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * Cartão de um finalista. Acende um de cada vez (delay pelo índice) crescendo
 * de uma escala menor; no suspense, fica apagado e imóvel. Mostra a foto da
 * sobremesa quando revelada e disponível.
 */
function FinalistCardView({
  card,
  index,
  reduce,
}: {
  card: FinalistCard;
  index: number;
  reduce: boolean;
}) {
  const revealed = card.number !== null;
  return (
    <motion.div
      className={revealed ? styles.cardOn : styles.cardOff}
      initial={false}
      animate={
        reduce
          ? { opacity: 1, scale: 1 }
          : revealed
            ? { opacity: 1, scale: [0.82, 1.06, 1] }
            : { opacity: 1, scale: 1 }
      }
      transition={
        reduce || !revealed
          ? { duration: reduce ? 0.3 : 0 }
          : { duration: 0.6, delay: 0.35 + index * 0.9, ease: "easeOut" }
      }
    >
      <div className={styles.cardLabel}>{card.label}</div>
      {revealed && card.photoUrl ? (
        <img className={styles.cardPhoto} src={card.photoUrl} alt="" />
      ) : null}
      <div className={styles.cardNumber}>{revealed ? `#${card.number}` : "?"}</div>
      <div className={styles.cardScore}>{card.score}</div>
    </motion.div>
  );
}
