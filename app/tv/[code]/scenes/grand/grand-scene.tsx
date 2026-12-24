"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";

import { Skeleton } from "../../../../_ui/skeleton";
import { pickMaster } from "../../../../../lib/game/sponsorship";
import { useClosing, useReveal, useSponsors } from "../../../../../lib/realtime/hooks";
import { revealView } from "../../../../../lib/ui/reveal-view";
import type { PodiumRow } from "../../../../../lib/ui/tv/grand-view";
import {
  duelCards,
  duelVotesLabel,
  grandSponsorLine,
  marginLabel,
  podiumRows,
} from "../../../../../lib/ui/tv/grand-view";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import { ChampionConfetti } from "./champion-confetti";
import styles from "./grand.module.css";

/** Moedas do pódio: campeão, vice, bronze (regras de negócio § Encerramento). */
const PODIUM_COINS = [500, 300, 150] as const;

/**
 * Cena `grand` da TV (grande revelação). Revelação é cena **limpa**: o chrome
 * de faixa prata e carrossel ouro fica escondido (o shell cuida). A **exceção**
 * é a chamada própria da cota Master no alto — uma linha única, não o chrome.
 *
 * Drama (mesma pegada do "VENDIDO!" do leilão): no suspense o título faz **uma**
 * entrada (sem loop — não pisca) e o duelo fica oculto; ao revelar o campeão
 * (step "Campeão"), o cartão vencedor cresce e sobe confete. O **último** sub-passo passa a ser o **pódio completo**
 * (não há mais bloco "QUEM FEZ CADA PRATO": o pódio já mostra autor e
 * sobremesa, agora com a foto). Tudo respeita `prefers-reduced-motion`.
 */
export default function GrandScene({ code, identity, revealStep }: TvSceneProps) {
  const reveal = useReveal(code, identity);
  const closing = useClosing(code, identity);
  const sponsors = useSponsors(code, identity);
  const reduce = useReducedMotion() ?? false;
  const [masterDraw] = useState(() => Math.random());

  if (reveal.isPending) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" width="100%" height="520px" />
      </div>
    );
  }

  const step = reveal.data?.revealStep ?? revealStep;
  const results = reveal.data?.results ?? [];
  const view = revealView("grand_reveal", step);
  const isPodium = view?.isLast ?? false;
  const championRevealed = step >= 1;

  // Sorteio fixo por montagem da cena: a chamada não troca a cada re-render.
  const master = pickMaster(sponsors.data?.masters ?? [], () => masterDraw);
  const sponsorLine = grandSponsorLine(master);

  const cards = duelCards(results, step);
  const champion = cards[0];
  const runnerUp = cards[1];
  const diff =
    champion?.votes !== null && champion?.votes !== undefined && runnerUp?.votes != null
      ? champion.votes - runnerUp.votes
      : null;
  const landslide = diff !== null ? marginLabel(diff) : null;

  const podium = podiumRows(results, closing.data?.pot ?? null, PODIUM_COINS);

  return (
    <div className={styles.screen}>
      {championRevealed && !isPodium ? <ChampionConfetti trigger={step} reduce={reduce} /> : null}

      <header className={styles.top}>
        <div className={styles.brand}>FAMILY BATTLE</div>
        <div className={styles.steps}>
          {(view?.steps ?? []).map((label, i) => (
            <span key={label} className={i === step ? styles.stepOn : styles.stepOff}>
              {label}
            </span>
          ))}
        </div>
      </header>

      {sponsorLine ? <div className={styles.sponsor}>{sponsorLine}</div> : null}

      {isPodium ? (
        <section className={styles.podiumFull}>
          <div className={styles.sectionTitle}>PÓDIO</div>
          {podium.map((p, i) => (
            <PodiumRowView key={p.pos} row={p} index={i} reduce={reduce} />
          ))}
        </section>
      ) : (
        <>
          <div className={styles.title}>
            <div className={styles.kicker}>GRANDE FINAL</div>
            <motion.h1
              key={championRevealed ? "revealed" : "suspense"}
              className={styles.headline}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              animate={
                reduce
                  ? { opacity: 1 }
                  : championRevealed
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 1, scale: 1 }
              }
              transition={
                reduce
                  ? { duration: 0.3 }
                  : championRevealed
                    ? { type: "spring", stiffness: 320, damping: 20 }
                    : { duration: 0.5, ease: "easeOut" }
              }
            >
              {champion && champion.number !== null
                ? `O campeão é o #${champion.number}!`
                : "E o campeão é…"}
            </motion.h1>
          </div>
          <div className={styles.duel}>
            {cards.map((card, i) => {
              const won = card.number !== null && i === 0;
              return (
                <motion.div
                  key={i}
                  className={won ? styles.duelWin : styles.duelCard}
                  initial={false}
                  animate={
                    reduce || card.number === null
                      ? { opacity: 1, scale: 1 }
                      : won
                        ? { opacity: 1, scale: [0.85, 1.08, 1] }
                        : { opacity: 1, scale: [0.9, 1] }
                  }
                  transition={
                    reduce || card.number === null
                      ? { duration: reduce ? 0.3 : 0 }
                      : { duration: 0.6, delay: won ? 0.2 : 0.6, ease: "easeOut" }
                  }
                >
                  <div className={styles.duelKicker}>{card.kicker}</div>
                  <div className={styles.duelNumber}>
                    {card.number !== null ? `#${card.number}` : "?"}
                  </div>
                  <div className={styles.duelVotes}>
                    {duelVotesLabel(card.votes)}
                  </div>
                </motion.div>
              );
            })}
          </div>
          <AnimatePresence>
            {landslide ? (
              <motion.div
                className={styles.verdict}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.3 : 0.4, delay: reduce ? 0 : 0.5 }}
              >
                <span className={styles.verdictChip}>
                  Diferença de {diff} votos: <span className={styles.verdictHi}>{landslide}</span>
                </span>
                <span className={styles.verdictChip}>
                  Apostas do duelo <span className={styles.verdictHi}>pagas</span>
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

/**
 * Uma linha do pódio: entra deslizando de baixo, uma de cada vez. Mostra a foto
 * da sobremesa quando existe; sem foto, uma caixa do mesmo tamanho com o
 * número do prato, pra os nomes das três linhas ficarem na mesma coluna.
 */
function PodiumRowView({
  row,
  index,
  reduce,
}: {
  row: PodiumRow;
  index: number;
  reduce: boolean;
}) {
  const podiumClass =
    row.pos === 1 ? styles.podium1 : row.pos === 2 ? styles.podium2 : styles.podium3;
  return (
    <motion.div
      className={podiumClass}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: reduce ? 0.3 : 0.5, delay: reduce ? 0 : index * 0.25 }}
    >
      <div className={styles.podiumPos}>{row.pos}º</div>
      {row.photoUrl ? (
        <img className={styles.podiumPhoto} src={row.photoUrl} alt="" />
      ) : (
        <div className={styles.podiumPhotoEmpty} aria-hidden="true">
          {row.number !== null ? `#${row.number}` : "#?"}
        </div>
      )}
      <div className={styles.podiumWho}>
        <div className={styles.podiumName}>{row.name}</div>
        <div className={styles.podiumDish}>
          {row.number !== null ? `#${row.number}` : "#?"} · {row.dessert ?? "—"}
        </div>
      </div>
      <div className={styles.podiumPrize}>
        <div className={styles.podiumMoney}>{row.money}</div>
        <div className={styles.podiumCoins}>{row.coins}</div>
      </div>
    </motion.div>
  );
}
