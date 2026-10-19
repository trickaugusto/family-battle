"use client";

import { useState, useTransition } from "react";

import type { ShowcaseListing } from "../../../../lib/server/read/showcase";
import { buyListingAction } from "../../../../lib/server/actions/showcase";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useShowcase, useWallet } from "../../../../lib/realtime/hooks";
import { buyButton, buyErrorText } from "../../../../lib/ui/showcase-view";
import { AuctionMoments } from "../../../_ui/auction-moments";
import { BackButton } from "../../../_ui/back-button";
import { Skeleton } from "../../../_ui/skeleton";
import { WalletPill } from "../../../_ui/wallet-pill";
import { ListingSheet, type SheetTarget } from "./listing-sheet";
import { MyGifts } from "./my-gifts";
import styles from "./vitrine.module.css";

type Tab = "shop" | "mine";

function toTarget(l: ShowcaseListing): SheetTarget {
  return { itemId: l.itemId, name: l.name, seller: l.ownerName, price: l.price };
}

/**
 * Vitrine de revenda (canvas "Celular · Vitrine de revenda"): anúncios com
 * "Comprar" + confirmação, e "Meus presentes" pra registrar e anunciar. A
 * revenda não anima; o "VENDIDO!" e o "SEM LANCE..." aqui são só do leilão
 * da casa.
 */
export function ShowcaseView({ code, participantId, initialTab }: { code: string; participantId: string; initialTab: Tab }) {
  useEventChannel(code);
  const showcase = useShowcase(code, participantId);
  const wallet = useWallet(code, participantId);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const balance = wallet.data?.balance ?? 0;
  const data = showcase.data;
  const phase = data?.phase ?? "";

  const buy = (t: SheetTarget): void => {
    startTransition(async () => {
      const result = await buyListingAction(code, {
        itemId: t.itemId,
        expectedPrice: t.price,
        idempotencyKey: crypto.randomUUID(),
      });
      if (result.ok) {
        setTarget(null);
        setNote(null);
        setFlash(`Comprado! Combine a entrega com ${t.seller}.`);
      } else if (result.reason === "price_changed") {
        setTarget({ ...t, price: result.price });
        setNote(`O preço mudou pra ${result.price}. Confirma de novo?`);
      } else {
        setTarget(null);
        setNote(null);
        setFlash(buyErrorText(result.reason));
      }
      void showcase.refetch();
      void wallet.refetch();
    });
  };

  return (
    <main className={styles.screen}>
      <AuctionMoments code={code} identity={participantId} />
      <header className={styles.header}>
        <div className={styles.topRow}>
          <BackButton href={`/e/${code}/leilao`} ariaLabel="Voltar ao leilão" />
          <WalletPill code={code} balance={wallet.data ? balance : null} />
        </div>
        <div className={styles.titleBlock}>
          <span className={styles.kicker}>LEILÃO · VITRINE</span>
          <h1 className={styles.title}>Revenda de presentes</h1>
        </div>
      </header>

      <nav className={styles.tabs}>
        {(
          [
            ["shop", "Vitrine"],
            ["mine", "Meus presentes"],
          ] as const
        ).map(([key, label]) => (
          <button key={key} type="button" className={`${styles.tab} ${tab === key ? styles.tabOn : ""}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>

      {flash ? (
        <p className={styles.flash} role="status">
          {flash}
        </p>
      ) : null}

      {showcase.isPending || !data ? (
        <Skeleton variant="card" count={3} />
      ) : tab === "shop" ? (
        <>
          <p className={styles.muted}>
            {phase === "auction"
              ? "Quem tocar primeiro em comprar leva. As moedas vão direto pro dono, e a entrega é em mão."
              : phase === "closed"
                ? "A vitrine fechou com o fim do evento."
                : "A vitrine abre durante o leilão."}
          </p>
          <div className={styles.list}>
            {data.listings.length === 0 ? <p className={styles.empty}>Nenhum presente à venda agora.</p> : null}
            {data.listings.map((l) => {
              const btn = buyButton(l, balance, phase);
              return (
                <div key={l.itemId} className={styles.listing}>
                  {l.photoUrl ? (
                    <img className={styles.photo} src={l.photoUrl} alt={l.name} />
                  ) : (
                    <div className={styles.photo}>sem foto</div>
                  )}
                  <div className={styles.listingText}>
                    <span className={styles.listingName}>{l.name}</span>
                    <span className={styles.muted}>
                      Presente nº {l.number} · de {l.mine ? "você" : l.ownerName}
                    </span>
                    <span className={styles.listingPrice}>{l.price} moedas</span>
                  </div>
                  <button
                    type="button"
                    className={styles.buy}
                    disabled={btn.disabled || pending}
                    onClick={() => {
                      setFlash(null);
                      setNote(null);
                      setTarget(toTarget(l));
                    }}
                  >
                    {btn.label}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <MyGifts code={code} gifts={data.mine} phase={phase} onChanged={() => void showcase.refetch()} />
      )}

      {target ? (
        <ListingSheet target={target} note={note} pending={pending} onCancel={() => setTarget(null)} onConfirm={() => buy(target)} />
      ) : null}
    </main>
  );
}
