"use client";

import { useState, useTransition } from "react";

import type { MyGift } from "../../../../lib/server/read/showcase";
import { registerGiftAction, setListingAction } from "../../../../lib/server/actions/showcase";
import { listButton, stepListPrice } from "../../../../lib/ui/showcase-view";
import { ButtonSpinner } from "../../../_ui/button-spinner";
import styles from "./vitrine.module.css";

/** Um presente meu: "O que tinha dentro?" + preço na vitrine (canvas "Meus presentes"). */
function GiftCard({ code, gift, open, onChanged }: { code: string; gift: MyGift; open: boolean; onChanged: () => void }) {
  const [what, setWhat] = useState(gift.name ?? "");
  const [price, setPrice] = useState(gift.listedPrice ?? Math.max(10, gift.paid));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const listed = gift.listedPrice !== null;
  const dirtyName = what.trim() !== "" && what.trim() !== (gift.name ?? "");
  const btn = listButton(what, gift.listedPrice);

  const run = (fn: () => Promise<{ ok: boolean; reason?: string }>): void => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError("Não deu pra salvar. Tente de novo.");
      onChanged();
    });
  };

  const list = (): void =>
    run(async () => {
      if (dirtyName) {
        const reg = await registerGiftAction(code, { itemId: gift.itemId, name: what });
        if (!reg.ok) return reg;
      }
      return setListingAction(code, { itemId: gift.itemId, price });
    });

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.cardTitle}>Presente nº {gift.number}</span>
        <span className={styles.muted}>comprado por {gift.paid}</span>
      </div>
      <label htmlFor={`what-${gift.itemId}`} className={styles.label}>
        O que tinha dentro?
      </label>
      <input
        id={`what-${gift.itemId}`}
        className={styles.input}
        value={what}
        maxLength={40}
        disabled={listed || pending}
        onChange={(e) => setWhat(e.target.value)}
        placeholder="Ex: Meias de rena"
      />
      {dirtyName && !listed ? (
        <button type="button" className={styles.ghost} disabled={pending} onClick={() => run(() => registerGiftAction(code, { itemId: gift.itemId, name: what }))}>
          Salvar o que era
        </button>
      ) : null}
      <span className={styles.muted}>
        {listed ? "Pra mudar o nome, tire da vitrine antes." : "Aparece no encerramento da TV. Pra revender, o nome é obrigatório."}
      </span>

      {open ? (
        <>
          <span className={styles.label}>Preço na vitrine (você define)</span>
          <div className={styles.priceRow}>
            <button type="button" className={styles.priceStep} aria-label="Diminuir preço" onClick={() => setPrice(stepListPrice(price, -1))}>
              −
            </button>
            <span className={styles.priceValue}>{price}</span>
            <button type="button" className={styles.priceStep} aria-label="Aumentar preço" onClick={() => setPrice(stepListPrice(price, 1))}>
              +
            </button>
          </div>
          <button type="button" className={styles.primary} disabled={btn.disabled || pending} onClick={list}>
            {pending ? <ButtonSpinner /> : null}
            {btn.label}
          </button>
          {listed ? (
            <button type="button" className={styles.ghost} disabled={pending} onClick={() => run(() => setListingAction(code, { itemId: gift.itemId, price: null }))}>
              Tirar da vitrine
            </button>
          ) : null}
        </>
      ) : null}
      {error ? <span className={styles.notice} role="alert">{error}</span> : null}
    </section>
  );
}

/** Aba "Meus presentes": registrar e anunciar (anunciar só durante o leilão). */
export function MyGifts({ code, gifts, phase, onChanged }: { code: string; gifts: MyGift[]; phase: string; onChanged: () => void }) {
  if (gifts.length === 0) {
    return <p className={styles.empty}>Você ainda não tem presentes. Bora dar lance no leilão!</p>;
  }
  const open = phase === "auction";
  return (
    <div className={styles.list}>
      {gifts.map((g) => (
        <GiftCard key={`${g.itemId}-${g.listedPrice ?? "x"}-${g.name ?? ""}`} code={code} gift={g} open={open} onChanged={onChanged} />
      ))}
      {open ? (
        <p className={styles.footnote}>Dá pra mudar o preço ou tirar da vitrine enquanto ninguém comprou.</p>
      ) : (
        <p className={styles.footnote}>A vitrine fechou. Ainda dá pra dizer o que tinha dentro.</p>
      )}
    </div>
  );
}
