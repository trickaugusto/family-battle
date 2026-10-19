"use client";

import { useState, useTransition } from "react";

import type { MyGift } from "../../../../lib/server/read/showcase";
import { registerGiftAction, setListingAction } from "../../../../lib/server/actions/showcase";
import { nameFieldLocked, nameStatusText } from "../../../../lib/ui/gift-name";
import { listButton, stepListPrice } from "../../../../lib/ui/showcase-view";
import { useNameAutosave } from "../../../../lib/ui/use-name-autosave";
import { ButtonSpinner } from "../../../_ui/button-spinner";
import { PhotoInput } from "../../../_ui/photo-input";
import styles from "./vitrine.module.css";

/**
 * Um presente meu: "O que tinha dentro?" (salva sozinho) + preço na vitrine
 * (canvas "Meus presentes"). O campo trava quando o presente está anunciado
 * ou com o anúncio/retirada a caminho (`pending`), nunca durante o salvamento
 * automático: isso derrubaria o foco de quem está digitando.
 */
function GiftCard({ code, gift, open, onChanged }: { code: string; gift: MyGift; open: boolean; onChanged: () => void }) {
  const [price, setPrice] = useState(gift.listedPrice ?? Math.max(10, gift.paid));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const listed = gift.listedPrice !== null;
  const name = useNameAutosave({
    initial: gift.name,
    listed,
    save: async (value) => {
      const result = await registerGiftAction(code, { itemId: gift.itemId, name: value });
      if (result.ok) onChanged();
      return result.ok;
    },
  });
  const btn = listButton(name.draft, gift.listedPrice);
  const statusText = nameStatusText(name.status);

  const run = (fn: () => Promise<{ ok: boolean; reason?: string }>): void => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError("Não deu pra salvar. Tente de novo.");
      onChanged();
    });
  };

  // Salva o nome digitado antes de anunciar (a vitrine mostra o nome). Se o
  // nome não salvar, o status do campo já avisa e o anúncio não sai.
  const list = (): void => {
    setError(null);
    startTransition(async () => {
      if (await name.flush()) {
        const result = await setListingAction(code, { itemId: gift.itemId, price });
        if (!result.ok) setError("Não deu pra salvar. Tente de novo.");
      }
      onChanged();
    });
  };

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
        value={name.draft}
        maxLength={40}
        disabled={nameFieldLocked(listed, pending)}
        onChange={(e) => name.onType(e.target.value)}
        onBlur={() => void name.flush()}
        placeholder="Ex: Meias de rena"
      />
      <span className={`${styles.saveStatus} ${name.status === "error" ? styles.saveError : ""}`} role="status">
        {statusText}
      </span>
      <span className={styles.muted}>
        {listed ? "Pra mudar o nome, tire da vitrine antes." : "Aparece no encerramento da TV. Pra revender, o nome é obrigatório."}
      </span>

      <span className={styles.label}>Foto do presente aberto</span>
      {gift.photoUrl ? <img className={styles.giftPhoto} src={gift.photoUrl} alt={gift.name ?? `Presente nº ${gift.number}`} /> : null}
      <PhotoInput code={code} kind="gift" targetId={gift.itemId} onUploaded={() => onChanged()} />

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
        <GiftCard key={g.itemId} code={code} gift={g} open={open} onChanged={onChanged} />
      ))}
      {open ? (
        <p className={styles.footnote}>Dá pra mudar o preço ou tirar da vitrine enquanto ninguém comprou.</p>
      ) : (
        <p className={styles.footnote}>A vitrine fechou. Ainda dá pra dizer o que tinha dentro.</p>
      )}
    </div>
  );
}
