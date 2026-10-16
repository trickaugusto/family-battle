"use client";

import { momentAnnouncement } from "../../lib/ui/auction-moment";
import { useAuctionMoment } from "../../lib/ui/use-auction-moment";
import { NoBidMoment } from "./no-bid-moment";
import { SoldCelebration } from "./sold-celebration";
import styles from "./auction-moments.module.css";

/**
 * Camada dos momentos do leilão ("VENDIDO!" e "SEM LANCE...") pra todos os
 * celulares e o leiloeiro. A região viva fica sempre montada (leitores de
 * tela só anunciam mudança em região que já existia); as animações são
 * `aria-hidden`.
 */
export function AuctionMoments({ code, identity }: { code: string; identity: string }) {
  const { moment, dismiss } = useAuctionMoment(code, identity);
  return (
    <>
      <div className={styles.srOnly} role="status" aria-atomic="true">
        {moment ? momentAnnouncement(moment) : ""}
      </div>
      <SoldCelebration sale={moment?.kind === "sold" ? moment.sale : null} onDone={dismiss} />
      <NoBidMoment pass={moment?.kind === "pass" ? moment.pass : null} onDone={dismiss} />
    </>
  );
}
