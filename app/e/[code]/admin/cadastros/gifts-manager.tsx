"use client";

import { useState, useTransition } from "react";

import type { Phase } from "../../../../../lib/game/types";
import {
  addGiftAction,
  randomizeStartBidsAction,
  removeLastGiftAction,
  stepGiftStartBidAction,
} from "../../../../../lib/server/actions/auction";
import { useEventChannel } from "../../../../../lib/realtime/channel";
import { useGifts } from "../../../../../lib/realtime/hooks";
import { canStep, giftsEditMode, giftsSummaryLine } from "../../../../../lib/ui/gifts-view";
import { ButtonSpinner } from "../../../../_ui/button-spinner";
import { Skeleton } from "../../../../_ui/skeleton";
import styles from "./gifts.module.css";

/** Ícone de presente do canvas. */
function GiftIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

/**
 * Aba "Presentes" dos Cadastros (canvas "Admin · Cadastros"): quantidade com
 * −/+, "Gerar valores aleatoriamente" (D12) e o lance inicial de cada
 * presente com −/+ preso na faixa. Durante o leilão só dá pra adicionar.
 */
export function GiftsManager({ code, identity }: { code: string; identity: string }) {
  useEventChannel(code);
  const gifts = useGifts(code, identity);
  const [pending, startTransition] = useTransition();
  const [confirmRandom, setConfirmRandom] = useState(false);

  if (gifts.isPending) return <Skeleton variant="card" count={2} />;
  if (!gifts.data) return <p className={styles.note}>Não deu pra carregar os presentes.</p>;

  const { range, items, summary } = gifts.data;
  const mode = giftsEditMode(gifts.data.phase as Phase);
  const run = (fn: () => Promise<unknown>): void => {
    startTransition(async () => {
      await fn();
      void gifts.refetch();
    });
  };

  const randomize = (): void => {
    if (items.length > 0 && !confirmRandom) {
      setConfirmRandom(true);
      return;
    }
    setConfirmRandom(false);
    run(() => randomizeStartBidsAction(code));
  };

  return (
    <>
      <section className={styles.card}>
        <p className={styles.lead}>Todos os presentes são mistério. Sem nome nem foto: só a quantidade.</p>
        <div className={styles.row}>
          <span className={styles.rowLabel}>Quantos presentes</span>
          <button type="button" className={styles.step} aria-label="Menos presentes" disabled={pending || mode !== "full" || items.length === 0} onClick={() => run(() => removeLastGiftAction(code))}>
            −
          </button>
          <span className={styles.qty}>{items.length}</span>
          <button type="button" className={styles.step} aria-label="Mais presentes" disabled={pending || mode === "read_only"} onClick={() => run(() => addGiftAction(code))}>
            +
          </button>
        </div>
        {mode === "full" ? (
          <button type="button" className={styles.random} disabled={pending || items.length === 0} onClick={randomize}>
            {pending ? <ButtonSpinner /> : null}
            {confirmRandom ? "Trocar todos os valores? Toque de novo" : "Gerar valores aleatoriamente"}
          </button>
        ) : null}
        <p className={styles.note}>{giftsSummaryLine(summary, range)}</p>
        {mode === "add_only" ? <p className={styles.note}>Leilão rolando: presente novo entra no fim da fila.</p> : null}
        {mode === "read_only" ? <p className={styles.note}>Leilão encerrado.</p> : null}
      </section>

      <div className={styles.grid}>
        {items.map((g) => (
          <div key={g.itemId} className={styles.gift}>
            <GiftIcon />
            <span className={styles.giftNumber}>nº {g.number}</span>
            {mode === "full" ? (
              <span className={styles.bidRow}>
                <button type="button" className={styles.mini} aria-label={`Diminuir lance do presente nº ${g.number}`} disabled={pending || !canStep(g.startBid, -1, range)} onClick={() => run(() => stepGiftStartBidAction(code, { itemId: g.itemId, delta: -1 }))}>
                  −
                </button>
                <span className={styles.bid}>{g.startBid}</span>
                <button type="button" className={styles.mini} aria-label={`Aumentar lance do presente nº ${g.number}`} disabled={pending || !canStep(g.startBid, 1, range)} onClick={() => run(() => stepGiftStartBidAction(code, { itemId: g.itemId, delta: 1 }))}>
                  +
                </button>
              </span>
            ) : (
              <span className={styles.bid}>{g.startBid}</span>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
