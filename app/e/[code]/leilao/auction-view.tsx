"use client";

import Link from "next/link";

import { useEventChannel } from "../../../../lib/realtime/channel";
import { useAuction, useWallet } from "../../../../lib/realtime/hooks";
import type { AuctionRead } from "../../../../lib/server/read/auction";
import { richList } from "../../../../lib/ui/auction-view";
import { AuctionMoments } from "../../../_ui/auction-moments";
import { BackButton } from "../../../_ui/back-button";
import { Skeleton } from "../../../_ui/skeleton";
import { WalletPill } from "../../../_ui/wallet-pill";
import styles from "./leilao.module.css";

function Header({ code, balance }: { code: string; balance: number | null }) {
  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <BackButton href={`/e/${code}`} ariaLabel="Voltar ao início" />
        <WalletPill code={code} balance={balance} />
      </div>
      <span className={styles.kicker}>LEILÃO · NATAL 2026</span>
    </header>
  );
}

/**
 * Leilão no celular: presente no martelo, meu saldo, últimas vendas e "Mais
 * ricos agora". Toda venda da casa toca o "VENDIDO!" e todo "Sem lance" toca
 * o "SEM LANCE..." pra todo mundo (D13).
 */
export function AuctionView({ code, participantId }: { code: string; participantId: string }) {
  useEventChannel(code);
  const auction = useAuction(code, participantId);
  const wallet = useWallet(code, participantId);
  const balance = wallet.data?.balance ?? null;

  // Os momentos ficam fora do `isPending`: a região viva é persistente e o
  // hook não remonta entre o carregando e o carregado.
  return (
    <>
      <AuctionMoments code={code} identity={participantId} />
      {auction.isPending ? (
        <main className={styles.screen}>
          <Header code={code} balance={balance} />
          <Skeleton variant="card" />
          <Skeleton variant="line" count={4} />
        </main>
      ) : (
        <AuctionBody code={code} data={auction.data} balance={balance} />
      )}
    </>
  );
}

function AuctionBody({ code, data, balance }: { code: string; data: AuctionRead | null | undefined; balance: number | null }) {
  const phase = data?.phase ?? "";
  const rich = data ? richList(data.ranking, data.meId) : [];

  return (
    <main className={styles.screen}>
      <Header code={code} balance={balance} />

      {phase === "auction" && data?.current ? (
        <section className={styles.hammer}>
          <span className={styles.hammerKicker}>NO MARTELO</span>
          <span className={styles.hammerName}>Presente nº {data.current.number}</span>
          <span className={styles.hammerSub}>Ninguém sabe o que tem dentro. Nem o leiloeiro.</span>
          <span className={styles.hammerBid}>
            lance inicial <strong>{data.current.startBid}</strong>
          </span>
        </section>
      ) : (
        <section className={styles.hammer}>
          <span className={styles.hammerKicker}>{phase === "auction" ? "FILA VAZIA" : "LEILÃO"}</span>
          <span className={styles.hammerName}>
            {phase === "auction"
              ? "Todos os presentes saíram"
              : phase === "closed"
                ? "Leilão encerrado"
                : "O leilão ainda não começou"}
          </span>
          {phase === "closed" ? (
            <span className={styles.hammerSub}>Diga o que ganhou em Meus presentes.</span>
          ) : null}
        </section>
      )}

      <Link href={`/e/${code}/vitrine`} className={styles.showcaseLink}>
        Vitrine de revenda · meus presentes
      </Link>

      {data && data.recentSales.length > 0 ? (
        <section className={styles.card}>
          <span className={styles.cardKicker}>ÚLTIMAS VENDAS</span>
          {data.recentSales.map((s) => (
            <div key={s.itemId} className={`${styles.saleRow} ${s.toMe ? styles.saleMine : ""}`}>
              <span>
                Presente nº {s.number} · {s.toMe ? "você" : s.buyerName}
              </span>
              <span className={styles.salePrice}>{s.price}</span>
            </div>
          ))}
        </section>
      ) : null}

      {rich.length > 0 ? (
        <section className={styles.card}>
          <span className={styles.cardKicker}>MAIS RICOS AGORA</span>
          {rich.map((r) => (
            <div key={`${r.rank}-${r.name}`} className={`${styles.richRow} ${r.me ? styles.richMe : ""}`}>
              <span>
                {r.rank}. {r.name}
              </span>
              <span className={styles.richCoins}>{r.balance}</span>
            </div>
          ))}
        </section>
      ) : null}
    </main>
  );
}
