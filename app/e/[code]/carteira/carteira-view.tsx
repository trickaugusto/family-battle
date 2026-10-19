"use client";

import { useState } from "react";

import { keepEntry, ledgerLabel, type LedgerFilter } from "../../../../lib/ui/ledger-view";
import { BackButton } from "../../../_ui/back-button";
import { CarteiraSkeleton } from "./carteira-skeleton";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useWallet } from "../../../../lib/realtime/hooks";
import styles from "./carteira.module.css";

const FILTERS: { key: LedgerFilter; label: string }[] = [
  { key: "all", label: "Tudo" },
  { key: "gains", label: "Ganhos" },
  { key: "spends", label: "Gastos" },
];

function Header({ code }: { code: string }) {
  return (
    <header className={styles.header}>
      <BackButton href={`/e/${code}`} ariaLabel="Voltar ao início" />
      <span className={styles.kicker}>CARTEIRA · NATAL 2026</span>
    </header>
  );
}

export function CarteiraView({ code, participantId }: { code: string; participantId: string }) {
  useEventChannel(code);
  const wallet = useWallet(code, participantId);
  const [filter, setFilter] = useState<LedgerFilter>("all");

  const balance = wallet.data?.balance ?? null;
  const ledger = (wallet.data?.ledger ?? []).filter((l) => keepEntry(l.amount, filter));

  // Sem dado da pessoa atual (primeira carga ou troca de pessoa): o mesmo
  // skeleton do loading.tsx da rota, nunca o saldo de outra pessoa nem uma
  // forma diferente da que já apareceu na navegação.
  if (wallet.isPending) {
    return <CarteiraSkeleton />;
  }

  return (
    <main className={styles.screen}>
      <Header code={code} />

      <section className={styles.balanceCard}>
        <span className={styles.balanceLabel}>◉ SALDO</span>
        <span className={styles.balanceValue}>{balance ?? "—"}</span>
        <span className={styles.balanceNote}>As moedas zeram no fim do evento.</span>
      </section>

      <nav className={styles.filters}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`${styles.filter} ${filter === f.key ? styles.filterActive : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </nav>

      <ul className={styles.ledger}>
        {ledger.length === 0 ? (
          <li className={styles.empty}>Nenhum lançamento ainda.</li>
        ) : (
          ledger.map((l, i) => (
            <li key={`${l.createdAt}-${i}`} className={styles.row}>
              <span className={styles.rowTitle}>{ledgerLabel(l.reason)}</span>
              <span className={`${styles.rowAmount} ${l.amount >= 0 ? styles.gain : styles.spend}`}>
                {l.amount >= 0 ? "+" : "−"}
                {Math.abs(l.amount)}
              </span>
            </li>
          ))
        )}
      </ul>

      <p className={styles.footer}>
        Só passam de uma pessoa pra outra na vitrine de revenda.
      </p>
    </main>
  );
}
