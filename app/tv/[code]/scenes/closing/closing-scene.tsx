"use client";

import { Skeleton } from "../../../../_ui/skeleton";
import { useClosing } from "../../../../../lib/realtime/hooks";
import {
  awardLines,
  awardsSectionTitle,
  balanceRows,
  closingSubtitle,
  giftLine,
} from "../../../../../lib/ui/tv/closing-view";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import styles from "./closing.module.css";

/** Pote em reais inteiros a partir de centavos ("R$ 90"). */
function reais(cents: number): string {
  return `R$ ${Math.round(cents / 100)}`;
}

/**
 * Cena `closing` da TV (encerramento, regras de negócio § Encerramento):
 * ranking de diversão (mais rico, mais pobre, presente mais caro), troféus
 * oficiais com o patrocinador que bancou, saldo final de todo mundo e o pote
 * em reais — a linha do pote some com menos de 2 cozinheiros pagos (`pot`
 * nulo). A TV não tem botão nenhum: o "encerrar e zerar" do protótipo é do
 * admin, não desta tela. Lógica derivada em `lib/ui/tv/closing-view.ts`.
 */
export default function ClosingScene({ code, identity }: TvSceneProps) {
  const closing = useClosing(code, identity);

  if (closing.isPending) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" width="100%" height="920px" />
      </div>
    );
  }

  const data = closing.data;
  const richest = data?.richest ?? null;
  const poorest = data?.poorest ?? null;
  const topGift = data?.topGift ?? null;
  const pot = data?.pot ?? null;
  const awardRows = data?.awards ?? [];
  const awards = awardLines(awardRows);
  const people = balanceRows(data?.balances ?? []);

  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <div className={styles.brand}>FAMILY BATTLE</div>
        <div className={styles.subtitle}>
          {closingSubtitle(data?.counts ?? { sold: 0, resales: 0 })}
        </div>
      </header>

      <div className={styles.headlineRow}>
        <h1 className={styles.headline}>Ranking de diversão</h1>
        {pot ? <div className={styles.pot}>Pote {reais(pot.potCents)}</div> : null}
      </div>

      <div className={styles.rankCards}>
        <div className={`${styles.rankCard} ${styles.rich}`}>
          <div className={styles.rankLabel}>MAIS RICO</div>
          <div className={styles.rankName}>{richest?.name ?? "—"}</div>
          <div className={styles.rankValue}>{richest ? `${richest.balance} moedas` : "—"}</div>
        </div>
        <div className={`${styles.rankCard} ${styles.poor}`}>
          <div className={styles.rankLabel}>MAIS POBRE</div>
          <div className={styles.rankName}>{poorest?.name ?? "—"}</div>
          <div className={styles.rankValue}>{poorest ? `${poorest.balance} moedas` : "—"}</div>
        </div>
        <div className={`${styles.rankCard} ${styles.gift}`}>
          <div className={styles.rankLabel}>PRESENTE MAIS CARO</div>
          <div className={styles.giftBody}>
            {topGift?.photoUrl ? (
              <img
                className={styles.giftPhoto}
                src={topGift.photoUrl}
                alt={topGift.openedName ?? `Presente nº ${topGift.number}`}
              />
            ) : null}
            <div className={styles.giftText}>
              <div className={styles.rankName}>{topGift ? `Presente nº ${topGift.number}` : "—"}</div>
              <div className={styles.giftDetail}>{giftLine(topGift)}</div>
            </div>
          </div>
        </div>
      </div>

      <section className={styles.awards}>
        <div className={styles.sectionTitle}>{awardsSectionTitle(awardRows)}</div>
        <div className={styles.awardCards}>
          {awards.map((a) => (
            <div key={a.title} className={styles.awardCard}>
              <div className={styles.trophy} aria-hidden="true">
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                  <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
                  <path d="M17 5h3v2a3 3 0 0 1-3 3" />
                  <path d="M7 5H4v2a3 3 0 0 0 3 3" />
                </svg>
              </div>
              <div className={styles.awardText}>
                <div className={styles.awardTitle}>{a.title}</div>
                <div className={styles.awardWinner}>{a.winner}</div>
                <div className={styles.awardWhy}>{a.why}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.balances}>
        <div className={styles.sectionTitle}>SALDO FINAL DE TODO MUNDO</div>
        <div className={styles.balanceGrid}>
          {people.map((p) => (
            <div key={p.name} className={styles.balanceRow}>
              <span className={styles.balanceName}>{p.name}</span>
              <span className={styles.balanceCoins}>{p.coins}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
