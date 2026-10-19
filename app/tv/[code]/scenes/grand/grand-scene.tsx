"use client";

import { Skeleton } from "../../../../_ui/skeleton";
import { masterForMoment, momentIndexForPhase } from "../../../../../lib/game/sponsorship";
import type { Phase } from "../../../../../lib/game/types";
import { useClosing, useReveal, useSponsors } from "../../../../../lib/realtime/hooks";
import { revealView } from "../../../../../lib/ui/reveal-view";
import {
  authorRows,
  duelCards,
  grandSponsorLine,
  marginLabel,
  podiumRows,
} from "../../../../../lib/ui/tv/grand-view";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import styles from "./grand.module.css";

/** Moedas do pódio: campeão, vice, bronze (regras de negócio § Encerramento). */
const PODIUM_COINS = [500, 300, 150] as const;

/**
 * Cena `grand` da TV (grande revelação). Revelação é cena **limpa**: o chrome
 * de faixa prata e carrossel ouro fica escondido (o shell cuida). A **exceção**
 * é a chamada própria da cota Master no alto — uma linha única, não o chrome.
 * No suspense (step 0) o campeão não sai no HTML; só a partir de "Campeão".
 */
export default function GrandScene({ code, identity, phase, revealStep }: TvSceneProps) {
  const reveal = useReveal(code, identity);
  const closing = useClosing(code, identity);
  const sponsors = useSponsors(code, identity);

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
  const isAuthors = view?.isLast ?? false;

  const master = masterForMoment(
    sponsors.data?.masters ?? [],
    momentIndexForPhase(phase as Phase),
  );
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
  const authors = authorRows(results);

  return (
    <div className={styles.screen}>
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

      {isAuthors ? (
        <div className={styles.authorsLayout}>
          <section className={styles.podium}>
            <div className={styles.sectionTitle}>PÓDIO</div>
            {podium.map((p) => {
              const podiumClass =
                p.pos === 1 ? styles.podium1 : p.pos === 2 ? styles.podium2 : styles.podium3;
              return (
                <div key={p.pos} className={podiumClass}>
                  <div className={styles.podiumPos}>{p.pos}º</div>
                  <div className={styles.podiumWho}>
                    <div className={styles.podiumName}>{p.name}</div>
                    <div className={styles.podiumDish}>
                      {p.number !== null ? `#${p.number}` : "#?"} · {p.dessert ?? "—"}
                    </div>
                  </div>
                  <div className={styles.podiumPrize}>
                    <div className={styles.podiumMoney}>{p.money}</div>
                    <div className={styles.podiumCoins}>{p.coins}</div>
                  </div>
                </div>
              );
            })}
          </section>
          <section className={styles.authors}>
            <div className={styles.sectionTitle}>QUEM FEZ CADA PRATO</div>
            <div className={styles.authorsGrid}>
              {authors.map((a) => (
                <div key={a.number ?? a.name} className={styles.authorCard}>
                  <span className={styles.authorNumber}>{a.number !== null ? `#${a.number}` : "#?"}</span>
                  <span className={styles.authorWho}>
                    <span className={styles.authorName}>{a.name}</span>
                    <span className={styles.authorDish}>{a.dessert ?? "—"}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className={styles.title}>
            <div className={styles.kicker}>GRANDE FINAL</div>
            <h1 className={styles.headline}>
              {champion && champion.number !== null ? `O campeão é o #${champion.number}!` : "E o campeão é…"}
            </h1>
          </div>
          <div className={styles.duel}>
            {cards.map((card, i) => {
              const won = card.number !== null && i === 0;
              return (
                <div key={i} className={won ? styles.duelWin : styles.duelCard}>
                  <div className={styles.duelKicker}>{card.kicker}</div>
                  <div className={styles.duelNumber}>{card.number !== null ? `#${card.number}` : "?"}</div>
                  <div className={styles.duelVotes}>
                    {card.votes !== null ? `${card.votes} votos` : "? votos"}
                  </div>
                </div>
              );
            })}
          </div>
          {landslide ? (
            <div className={styles.verdict}>
              <span className={styles.verdictChip}>
                Diferença de {diff} votos: <span className={styles.verdictHi}>{landslide}</span>
              </span>
              <span className={styles.verdictChip}>
                Apostas do duelo <span className={styles.verdictHi}>pagas</span>
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
