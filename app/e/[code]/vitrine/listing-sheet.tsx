"use client";

import { ButtonSpinner } from "../../../_ui/button-spinner";
import styles from "./vitrine.module.css";

export interface SheetTarget {
  itemId: string;
  name: string;
  seller: string;
  price: number;
}

/** "CONFIRMAR COMPRA" do canvas (sheet por cima da vitrine). */
export function ListingSheet({
  target,
  note,
  pending,
  onCancel,
  onConfirm,
}: {
  target: SheetTarget;
  note: string | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className={styles.sheetBackdrop}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="buy-title">
        <span className={styles.sheetKicker}>CONFIRMAR COMPRA</span>
        <span id="buy-title" className={styles.sheetTitle}>
          {target.name}
        </span>
        <span className={styles.sheetSub}>
          de {target.seller} · saem {target.price} moedas do seu saldo
        </span>
        {note ? (
          <span className={styles.notice} role="alert">
            {note}
          </span>
        ) : null}
        <div className={styles.sheetActions}>
          <button type="button" className={styles.ghost} disabled={pending} onClick={onCancel}>
            Voltar
          </button>
          <button type="button" className={styles.primary} disabled={pending} onClick={onConfirm} autoFocus>
            {pending ? <ButtonSpinner /> : null}
            Comprar por {target.price}
          </button>
        </div>
      </div>
    </div>
  );
}
