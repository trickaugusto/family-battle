"use client";

import { useEffect, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";

import { pinLength } from "../../../../lib/game/identity";
import type { Role } from "../../../../lib/game/types";
import { enterAction } from "../../../../lib/server/actions/identity";
import { entryReducer, initialEntryState } from "../../../../lib/ui/entry-state";
import { ConfirmStep } from "./confirm-step";
import { NameStep } from "./name-step";
import { PinStep } from "./pin-step";
import { WelcomeStep } from "./welcome-step";
import styles from "./entry.module.css";

export interface RosterPerson {
  participantId: string;
  name: string;
  role: Role;
  hasPin: boolean;
}

const PROGRESS: Record<string, number> = { name: 1, confirm: 1, pin: 2, ok: 3 };

export function EntryFlow({ code, people }: { code: string; people: RosterPerson[] }) {
  const [state, dispatch] = useReducer(entryReducer, undefined, initialEntryState);
  const router = useRouter();
  const submitting = useRef(false);

  const { step, person, pinPhase, digits, firstPin } = state;

  // Envia quando o PIN completa (no create, só no repeat).
  useEffect(() => {
    if (step !== "pin" || !person || submitting.current) return;
    const complete = digits.length === pinLength(person.role);
    const readyToSend = complete && pinPhase !== "create";
    if (!readyToSend) return;

    submitting.current = true;
    const timer = setTimeout(async () => {
      const result = await enterAction({
        code,
        participantId: person.participantId,
        pin: pinPhase === "repeat" ? firstPin! : digits,
        confirmPin: pinPhase === "repeat" ? digits : undefined,
      });
      submitting.current = false;
      dispatch({ type: "serverResult", result });
    }, 250);
    return () => {
      clearTimeout(timer);
      submitting.current = false;
    };
  }, [step, person, pinPhase, digits, firstPin, code]);

  // Ao entrar com sucesso, recarrega a página (que mostrará o início).
  useEffect(() => {
    if (step === "ok") {
      const timer = setTimeout(() => router.refresh(), 1500);
      return () => clearTimeout(timer);
    }
  }, [step, router]);

  const litBars = PROGRESS[step] ?? 1;

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.wordmark}>FAMILY BATTLE</span>
        <div className={styles.progress} aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className={`${styles.bar} ${i <= litBars ? styles.barOn : ""}`} />
          ))}
        </div>
      </header>

      {step === "name" ? (
        <NameStep people={people} onPick={(p) => dispatch({ type: "pick", person: p })} />
      ) : null}

      {step === "confirm" && person ? (
        <ConfirmStep
          name={person.name}
          onConfirm={() => dispatch({ type: "confirm" })}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : null}

      {step === "pin" && person ? (
        <PinStep
          person={person}
          pinPhase={pinPhase}
          digits={digits}
          error={state.error}
          onDigit={(d) => dispatch({ type: "digit", d })}
          onErase={() => dispatch({ type: "erase" })}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : null}

      {step === "ok" && person ? <WelcomeStep name={person.name} code={code} /> : null}
    </main>
  );
}
