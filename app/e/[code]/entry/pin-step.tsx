"use client";

import { pinLength } from "../../../../lib/game/identity";
import type { EntryPerson, PinPhase } from "../../../../lib/ui/entry-state";
import { PinPad } from "./pin-pad";
import styles from "./entry.module.css";

const TITLES: Record<PinPhase, string> = {
  create: "Crie um PIN de 4 números",
  repeat: "Digite o PIN de novo",
  enter: "Digite seu PIN",
};

const SUBTITLES: Record<PinPhase, string> = {
  create: "Ele impede que alguém entre como você. Anote ou use algo fácil de lembrar.",
  repeat: "Só pra conferir que não teve erro de digitação.",
  enter: "Você já entrou em outro celular.",
};

export function PinStep({
  person,
  pinPhase,
  digits,
  error,
  busy,
  status,
  onDigit,
  onErase,
  onBack,
}: {
  person: EntryPerson;
  pinPhase: PinPhase;
  digits: string;
  error: string | null;
  busy: boolean;
  status: string | null;
  onDigit: (d: string) => void;
  onErase: () => void;
  onBack: () => void;
}) {
  const len = pinLength(person.role);
  const title = pinPhase === "create" && len === 6 ? "Crie um PIN de 6 números" : TITLES[pinPhase];

  return (
    <>
      <div className={styles.block}>
        <span className={styles.pinKicker}>{person.name.toUpperCase()}</span>
        <h1 className={styles.pinTitle}>{title}</h1>
        <p className={styles.subtitle}>{SUBTITLES[pinPhase]}</p>
      </div>

      <div className={styles.dots}>
        {Array.from({ length: len }, (_, i) => (
          <span
            key={i}
            className={[
              styles.dot,
              i < digits.length ? styles.dotFilled : "",
              error ? styles.dotError : "",
              busy ? styles.dotBusy : "",
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ))}
      </div>

      <p className={styles.status} aria-live="polite">
        {status}
      </p>

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.spacer} />

      <PinPad onDigit={onDigit} onErase={onErase} disabled={busy} />
      <button type="button" className={styles.textButton} onClick={onBack} disabled={busy}>
        Não sou eu, voltar
      </button>
    </>
  );
}
