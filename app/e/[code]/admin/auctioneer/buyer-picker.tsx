"use client";

import { useState } from "react";

import type { BuyerOption } from "../../../../../lib/ui/auctioneer-view";
import styles from "./auctioneer.module.css";

/** "Quem levou?": lista de pessoas com o saldo (busca por nome). */
export function BuyerPicker({
  options,
  selectedId,
  onPick,
}: {
  options: BuyerOption[];
  selectedId: string | null;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase("pt-BR");
  const shown = q ? options.filter((o) => o.name.toLocaleLowerCase("pt-BR").includes(q)) : options;

  return (
    <>
      <span className={styles.label}>Quem levou?</span>
      {options.length > 6 ? (
        <input
          className={styles.search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar nome"
          aria-label="Buscar nome"
        />
      ) : null}
      <div className={styles.people} role="listbox" aria-label="Quem levou?">
        {shown.map((o) => {
          const on = o.participantId === selectedId;
          const cls = [
            styles.person,
            o.poor ? styles.personPoor : "",
            on ? (o.poor ? styles.personOnPoor : styles.personOn) : "",
          ].join(" ");
          return (
            <button
              key={o.participantId}
              type="button"
              role="option"
              aria-selected={on}
              className={cls}
              onClick={() => onPick(o.participantId)}
            >
              <span className={styles.personName}>{o.name}</span>
              <span className={styles.personBal}>{o.balance} moedas</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
