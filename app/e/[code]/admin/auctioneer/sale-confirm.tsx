"use client";

import { ButtonSpinner } from "../../../../_ui/button-spinner";
import { saleConfirmText } from "../../../../../lib/ui/auctioneer-view";
import styles from "./auctioneer.module.css";

/** Confirmação antes de gravar a venda (definitiva, D13). */
export function SaleConfirm({
  number,
  buyerName,
  price,
  pending,
  onBack,
  onConfirm,
}: {
  number: number;
  buyerName: string;
  price: number;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className={styles.confirm} role="alertdialog" aria-labelledby="sale-confirm-text">
      <span className={styles.confirmKicker}>CONFIRMAR VENDA</span>
      <p id="sale-confirm-text" className={styles.confirmText}>
        {saleConfirmText(number, buyerName, price)}
      </p>
      <span className={styles.hint}>A venda não tem volta: as moedas saem na hora.</span>
      <div className={styles.actions}>
        <button type="button" className={styles.back} disabled={pending} onClick={onBack}>
          Voltar
        </button>
        <button type="button" className={styles.sold} disabled={pending} onClick={onConfirm} autoFocus>
          {pending ? <ButtonSpinner /> : null}
          Vender por {price}
        </button>
      </div>
    </div>
  );
}
