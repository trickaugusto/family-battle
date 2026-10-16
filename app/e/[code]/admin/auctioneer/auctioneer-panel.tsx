"use client";

import { useState } from "react";

import { useAuction } from "../../../../../lib/realtime/hooks";
import { useSoldCelebration } from "../../../../../lib/ui/use-sold-celebration";
import { Skeleton } from "../../../../_ui/skeleton";
import { SoldCelebration } from "../../../../_ui/sold-celebration";
import { SellForm } from "./sell-form";
import styles from "./auctioneer.module.css";

function GiftIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

/**
 * Painel do leiloeiro (canvas "Admin · Leiloeiro"): presente no martelo,
 * "Vendido por quanto?", "Quem levou?", "Sem lance" e "Vendido!" com
 * confirmação. Depois da venda mostra "VENDA REGISTRADA" até "Próximo item".
 */
export function AuctioneerPanel({ code, identity }: { code: string; identity: string }) {
  const celebration = useSoldCelebration(code, identity);
  return (
    <>
      <SoldCelebration sale={celebration.sale} onDone={celebration.dismiss} />
      <Hammer code={code} identity={identity} />
    </>
  );
}

function Hammer({ code, identity }: { code: string; identity: string }) {
  const auction = useAuction(code, identity);
  const [doneLine, setDoneLine] = useState<string | null>(null);

  if (auction.isPending) return <Skeleton variant="card" count={2} />;
  if (!auction.data) return <p className={styles.hint}>Não deu pra carregar o leilão.</p>;

  const { current, counts, ranking } = auction.data;
  const position = counts.total - counts.queued + 1;

  if (doneLine) {
    return (
      <div className={styles.panel}>
        <div className={styles.done}>
          <span className={styles.doneKicker}>VENDA REGISTRADA</span>
          <span className={styles.doneLine}>{doneLine}</span>
          <span className={styles.hint}>Moedas debitadas. A TV já mostra a venda.</span>
        </div>
        <button type="button" className={styles.sold} onClick={() => setDoneLine(null)}>
          Próximo item
        </button>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.topRow}>
        <span className={styles.kicker}>ADMIN · LEILOEIRO</span>
        {current ? (
          <span className={styles.position}>
            presente {Math.min(position, counts.total)} de {counts.total} · ordem sorteada
          </span>
        ) : null}
      </div>

      {current ? (
        <>
          <div className={styles.giftCard}>
            <div className={styles.giftIcon}>
              <GiftIcon />
            </div>
            <div className={styles.giftText}>
              <span className={styles.giftName}>Presente nº {current.number}</span>
              <span className={styles.giftSub}>Mistério · lance inicial {current.startBid} · incremento 5</span>
            </div>
          </div>
          <SellForm
            key={current.itemId}
            code={code}
            item={current}
            ranking={ranking}
            onSold={setDoneLine}
            onChanged={() => void auction.refetch()}
          />
        </>
      ) : (
        <div className={styles.done}>
          <span className={styles.doneKicker}>FILA VAZIA</span>
          <span className={styles.hint}>
            {counts.sold} vendidos · {counts.removed} sem lance. Quando quiser, encerre o evento.
          </span>
        </div>
      )}
    </div>
  );
}
