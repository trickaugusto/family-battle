"use client";

import { useState } from "react";

import { keepEntry, ledgerLabel, type LedgerFilter } from "../../../../lib/ui/ledger-view";
import { BackButton } from "../../../_ui/back-button";
import { Skeleton } from "../../../_ui/skeleton";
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

  // Sem dado da pessoa atual (primeira carga ou troca de pessoa): skeleton do
  // saldo e das linhas, nunca o saldo de outra pessoa.
  if (wallet.isPending) {
    return (
      <main className={styles.screen}>
        <Header code={code} />
        <Skeleton variant="card" />
        <Skeleton variant="line" count={3} />
      </main>
    );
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
