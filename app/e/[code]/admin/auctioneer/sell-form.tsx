"use client";

import { useState, useTransition } from "react";

import type { RankingRow } from "../../../../../lib/server/read/auction";
import { passItemAction, sellItemAction } from "../../../../../lib/server/actions/auction";
import { buyerOptions, saleBlock, stepSalePrice } from "../../../../../lib/ui/auctioneer-view";
import { ButtonSpinner } from "../../../../_ui/button-spinner";
import { BuyerPicker } from "./buyer-picker";
import { SaleConfirm } from "./sale-confirm";
import styles from "./auctioneer.module.css";

export interface SellItem {
  itemId: string;
  number: number;
  startBid: number;
  passCount: number;
}

const BLOCKED = "Saldo insuficiente. O item vai pro segundo maior lance: escolha outra pessoa.";

function errorText(reason: string, balance?: number): string {
  if (reason === "insufficient_balance") return `${BLOCKED} (saldo atual: ${balance ?? 0})`;
  if (reason === "not_current") return "Esse presente já saiu do martelo. Atualizando a fila…";
  if (reason === "below_min_bid") return "O preço está abaixo do lance inicial.";
  return "Não deu pra registrar. Tente de novo.";
}

/**
 * "Vendido por quanto?" + "Quem levou?" + "Sem lance"/"Vendido!" de um
 * presente. Montado com `key` = presente, então o estado zera a cada item.
 * O bloqueio de saldo aqui é só preventivo; o servidor revalida.
 */
export function SellForm({
  code,
  item,
  ranking,
  onSold,
  onChanged,
}: {
  code: string;
  item: SellItem;
  ranking: RankingRow[];
  onSold: (line: string) => void;
  onChanged: () => void;
}) {
  const [price, setPrice] = useState(item.startBid);
  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const options = buyerOptions(ranking, price);
  const buyer = options.find((o) => o.participantId === buyerId) ?? null;
  const block = saleBlock(buyer, price);

  const sell = (): void => {
    if (!buyer) return;
    startTransition(async () => {
      const result = await sellItemAction(code, {
        itemId: item.itemId,
        buyerId: buyer.participantId,
        price,
        idempotencyKey: crypto.randomUUID(),
      });
      setConfirming(false);
      if (result.ok) onSold(`${buyer.name} · ${price} moedas`);
      else setError(errorText(result.reason, "balance" in result ? result.balance : undefined));
      onChanged();
    });
  };

  const noBid = (): void => {
    startTransition(async () => {
      const result = await passItemAction(code, {
        itemId: item.itemId,
        expectedPassCount: item.passCount,
        idempotencyKey: crypto.randomUUID(),
      });
      if (!result.ok) setError(errorText(result.reason));
      onChanged();
    });
  };

  if (confirming && buyer) {
    return (
      <SaleConfirm
        number={item.number}
        buyerName={buyer.name}
        price={price}
        pending={pending}
        onBack={() => setConfirming(false)}
        onConfirm={sell}
      />
    );
  }

  return (
    <>
      <span className={styles.label}>Vendido por quanto?</span>
      <div className={styles.priceRow}>
        <button type="button" className={styles.priceStep} aria-label="Diminuir valor" onClick={() => setPrice(stepSalePrice(price, -1, item.startBid))}>
          −
        </button>
        <input
          className={styles.priceInput}
          inputMode="numeric"
          aria-label="Valor da venda"
          value={price}
          onChange={(e) => setPrice(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))}
          onBlur={() => setPrice(Math.max(item.startBid, price))}
        />
        <button type="button" className={styles.priceStep} aria-label="Aumentar valor" onClick={() => setPrice(stepSalePrice(price, 1, item.startBid))}>
          +
        </button>
      </div>

      <BuyerPicker options={options} selectedId={buyerId} onPick={(id) => { setBuyerId(id); setError(null); }} />

      {block === "insufficient_balance" ? <div className={styles.blocked}>{BLOCKED}</div> : null}
      {error ? <div className={styles.error} role="alert">{error}</div> : null}

      <div className={styles.actions}>
        <button type="button" className={styles.noBid} disabled={pending} onClick={noBid}>
          Sem lance
        </button>
        <button type="button" className={styles.sold} disabled={pending || block !== null || price < item.startBid} onClick={() => setConfirming(true)}>
          {pending ? <ButtonSpinner /> : null}
          Vendido!
        </button>
      </div>
    </>
  );
}
