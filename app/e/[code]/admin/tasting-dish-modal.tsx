"use client";

import { useEffect } from "react";

import type { TastingTableRow } from "../../../../lib/ui/tasting-table";
import styles from "./admin.module.css";

/**
 * Detalhes de um prato da mesa: foto grande, número, sobremesa, quem fez e o
 * ingrediente secreto. Só o organizador abre (ele não vota nem dá nota).
 */
export function TastingDishModal({ row, onClose }: { row: TastingTableRow; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={styles.dishOverlay}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.dishModal} role="dialog" aria-modal="true" aria-label={`Prato número ${row.number}`}>
        {row.photoUrl ? (
          <img className={styles.dishModalPhoto} src={row.photoUrl} alt={`Foto de ${row.dessertName}`} />
        ) : (
          <div className={styles.dishModalNoPhoto}>O cozinheiro ainda não mandou foto</div>
        )}
        <div className={styles.dishModalHead}>
          <span className={styles.tastingNumber}>{row.number}</span>
          <h2 className={styles.dishModalTitle}>{row.dessertName}</h2>
        </div>
        <dl className={styles.dishModalFacts}>
          <dt>Quem fez</dt>
          <dd>{row.cookName}</dd>
          <dt>Ingrediente secreto</dt>
          <dd>{row.ingredientName}</dd>
        </dl>
        <p className={styles.tastingHint}>Só você vê isto. Ponha a plaquinha {row.number} na frente deste prato.</p>
        <button type="button" className={styles.dishModalClose} onClick={onClose} autoFocus>
          Fechar
        </button>
      </div>
    </div>
  );
}
