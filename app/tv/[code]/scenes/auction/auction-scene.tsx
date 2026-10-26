"use client";

import { useAuction, useSponsors } from "../../../../../lib/realtime/hooks";
import { momentAnnouncement } from "../../../../../lib/ui/auction-moment";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import {
  blockPosition,
  richestRows,
  salesFeed,
  upcomingLabels,
  type SalesFeedRow,
} from "../../../../../lib/ui/tv/auction-view";
import { Skeleton } from "../../../../_ui/skeleton";
import styles from "./auction.module.css";
import { TvAuctionMoment } from "./tv-moment";
import { useTvMoment } from "./use-tv-moment";

/** Cofre do presente no martelo — mesma silhueta do artboard, sem animação. */
function MysteryIcon() {
  return (
    <svg
      width="220"
      height="220"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

/** Uma linha de "VENDAS E REVENDAS". A cena só mostra o estado (R12). */
function SaleRow({ row }: { row: SalesFeedRow }) {
  const house = row.tag === "CASA";
  return (
    <div className={`${styles.saleRow} ${house ? styles.saleRowHouse : ""}`}>
      {row.tag ? (
        <span className={`${styles.saleTag} ${styles[`saleTag_${row.tag}`] ?? ""}`}>
          {row.tag}
        </span>
      ) : (
        <span className={styles.saleTagEmpty} aria-hidden />
      )}
      <div className={styles.saleInfo}>
        <span className={styles.saleItem}>{row.item}</span>
        <span className={`${styles.saleBuyer} ${house ? styles.saleBuyerHouse : ""}`}>
          {row.buyer}
        </span>
      </div>
      <span className={styles.salePrice}>{row.price}</span>
    </div>
  );
}

export default function AuctionScene({ code, identity }: TvSceneProps) {
  const auction = useAuction(code, identity);
  const sponsors = useSponsors(code, identity);
  const { moment, dismiss } = useTvMoment(code, identity);

  if (auction.isPending) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" height="140px" />
        <Skeleton variant="card" height="760px" />
      </div>
    );
  }

  const data = auction.data;
  const current = data?.current ?? null;
  const gold = sponsors.data?.golds[0] ?? null;
  const feed = salesFeed(data?.recentSales ?? [], data?.resales ?? []);
  const rich = richestRows(data?.ranking ?? []);
  const queue = upcomingLabels(data?.upcoming ?? []);

  return (
    <div className={styles.screen}>
      <div className={styles.srOnly} role="status" aria-atomic="true">
        {moment ? momentAnnouncement(moment) : ""}
      </div>
      <TvAuctionMoment moment={moment} onDone={dismiss} />
      <header className={styles.topBar}>
        <div className={styles.brandCol}>
          <div className={styles.brand}>FAMILY BATTLE</div>
          <div className={styles.liveRow}>
            <span className={styles.liveDot} />
            LEILÃO AO VIVO · todos os presentes são mistério · lance mínimo 10, incremento 5
          </div>
        </div>
        {data ? <div className={styles.position}>{blockPosition(data.counts)}</div> : null}
      </header>

      <div className={styles.body}>
        <div className={styles.block}>
          <div className={styles.mystery}>
            <MysteryIcon />
          </div>
          <div className={styles.blockText}>
            <div className={styles.kicker}>MISTÉRIO NO MARTELO</div>
            <div className={styles.giftName}>
              {current ? `Presente nº ${current.number}` : "Aguardando o martelo"}
            </div>
            <div className={styles.hint}>
              Ninguém sabe o que tem dentro.
              <br />
              Nem o leiloeiro.
            </div>
            <div className={styles.startRow}>
              lance inicial <span className={styles.start}>{current?.startBid ?? "—"}</span>
            </div>
          </div>
        </div>

        <div className={styles.sidebar}>
          <div className={styles.goldCard}>
            {gold?.logoUrl ? (
              <img className={styles.goldLogo} src={gold.logoUrl} alt={gold.name} />
            ) : (
              <div className={styles.goldLogoEmpty}>[logo]</div>
            )}
            <div className={styles.goldInfo}>
              <div className={styles.goldKicker}>PATROCÍNIO OURO</div>
              <div className={styles.goldName}>{gold?.name ?? "Sua marca aqui"}</div>
              <div className={styles.goldSlogan}>{gold?.slogan ?? "Patrocine o leilão da família"}</div>
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelTitle}>MAIS RICOS AGORA</div>
            {rich.length > 0 ? (
              rich.map((p) => (
                <div key={p.rank} className={styles.richRow}>
                  <span className={styles.richName}>
                    {p.rank}. {p.name}
                  </span>
                  <span className={styles.richCoins}>{p.coins}</span>
                </div>
              ))
            ) : (
              <div className={styles.emptyLine}>Ainda ninguém no ranking.</div>
            )}
          </div>

          <div className={`${styles.panel} ${styles.panelGrow}`}>
            <div className={styles.panelTitle}>VENDAS E REVENDAS</div>
            {feed.length > 0 ? (
              <div className={styles.feedList}>
                {feed.map((row, i) => <SaleRow key={`${row.item}-${i}`} row={row} />)}
              </div>
            ) : (
              <div className={styles.emptyLine}>Nenhuma venda ainda.</div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.upcoming}>
        A seguir:
        {queue.length > 0 ? (
          queue.map((label) => (
            <span key={label} className={styles.pill}>
              {label}
            </span>
          ))
        ) : (
          <span className={styles.emptyLine}>fila vazia</span>
        )}
      </div>
    </div>
  );
}
