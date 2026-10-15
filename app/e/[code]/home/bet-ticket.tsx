"use client";

import Link from "next/link";
import { useState } from "react";

import type { BetTicketRow } from "../../../../lib/ui/bet-ticket-view";
import styles from "./home.module.css";

/**
 * Bilhete das apostas na home, somente leitura e escondido por padrão (espelho
 * do DrawReveal). Mostra mercado, opção, stake e a odd travada; o detalhe fica
 * na tela de apostas. Não dá pra trocar nem cancelar — nenhuma escrita aqui.
 */
export function BetTicket({ code, rows }: { code: string; rows: BetTicketRow[] }) {
  const [shown, setShown] = useState(false);

  return (
    <section className={styles.drawCard}>
      <div className={styles.drawHead}>
        <p className={styles.actionTitle}>Seu bilhete</p>
        <button type="button" className={styles.drawToggle} onClick={() => setShown((v) => !v)}>
          {shown ? "Esconder" : "Toque pra ver"}
        </button>
      </div>

      {shown ? (
        <div className={styles.drawBody}>
          {rows.map((row, i) => (
            <div key={`${row.marketLabel}-${i}`} className={styles.drawItem}>
              <span className={styles.drawItemLabel}>
                {row.marketLabel} · {row.optionLabel}
              </span>
              <span className={styles.drawItemValue}>
                {row.stake} em {row.oddText} · paga {row.payout}
              </span>
            </div>
          ))}
          <Link href={`/e/${code}/apostas`} className={styles.payLink}>
            Ver minhas apostas
          </Link>
        </div>
      ) : (
        <span className={styles.drawMasked} aria-hidden>
          •••••••••
        </span>
      )}
    </section>
  );
}
