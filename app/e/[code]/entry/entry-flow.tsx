"use client";

import { useEffect, useReducer, useRef, useState } from "react";

import { pinLength } from "../../../../lib/game/identity";
import type { Role } from "../../../../lib/game/types";
import { enterAction } from "../../../../lib/server/actions/identity";
import { registerAction } from "../../../../lib/server/actions/participants";
import { entryReducer, initialEntryState } from "../../../../lib/ui/entry-state";
import { pinFeedback } from "../../../../lib/ui/pin-feedback";
import { ConfirmStep } from "./confirm-step";
import { EntryHeader } from "./entry-header";
import { NameStep } from "./name-step";
import { PinStep } from "./pin-step";
import { SignupStep } from "./signup-step";
import styles from "./entry.module.css";

export interface RosterPerson {
  participantId: string;
  name: string;
  role: Role;
  hasPin: boolean;
}

const PROGRESS: Record<string, number> = { name: 1, signup: 1, confirm: 1, pin: 2, done: 2 };

/**
 * Nome → confirmação → PIN. No PIN certo, o servidor redireciona (boas-vindas
 * pra quem criou agora, início pra quem voltou); aqui só seguramos a tela do
 * PIN enquanto a navegação acontece.
 */
export function EntryFlow({
  code,
  people,
  cookSignupOpen,
}: {
  code: string;
  people: RosterPerson[];
  /** Cadastro de cozinheiro ainda aberto (só no setup). */
  cookSignupOpen: boolean;
}) {
  const [state, dispatch] = useReducer(entryReducer, undefined, initialEntryState);
  const submitting = useRef(false);
  const [pinInFlight, setPinInFlight] = useState(false);
  const [registering, setRegistering] = useState(false);

  const { step, person, pinPhase, digits, firstPin } = state;

  async function submitSignup(): Promise<void> {
    if (registering) return;
    setRegistering(true);
    try {
      const result = await registerAction({
        code,
        name: state.signupName,
        choice: state.signupChoice,
        idempotencyKey: state.signupKey ?? crypto.randomUUID(),
      });
      dispatch({ type: "registered", result });
    } finally {
      setRegistering(false);
    }
  }

  // Envia quando o PIN completa (no create, só no repeat).
  useEffect(() => {
    if (step !== "pin" || !person || submitting.current) return;
    const complete = digits.length === pinLength(person.role);
    if (!complete || pinPhase === "create") return;

    submitting.current = true;
    setPinInFlight(true);
    const timer = setTimeout(async () => {
      const result = await enterAction({
        code,
        participantId: person.participantId,
        pin: pinPhase === "repeat" ? firstPin! : digits,
        confirmPin: pinPhase === "repeat" ? digits : undefined,
      });
      submitting.current = false;
      // No sucesso a action redireciona e pode não devolver nada.
      if (result) {
        setPinInFlight(false);
        dispatch({ type: "serverResult", result });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      submitting.current = false;
      setPinInFlight(false);
    };
  }, [step, person, pinPhase, digits, firstPin, code]);

  return (
    <main className={styles.screen}>
      <EntryHeader litBars={PROGRESS[step] ?? 1} />

      {step === "name" ? (
        <NameStep
          people={people}
          onPick={(p) => dispatch({ type: "pick", person: p })}
          onSignup={() => dispatch({ type: "startSignup", key: crypto.randomUUID() })}
        />
      ) : null}

      {step === "signup" ? (
        <SignupStep
          name={state.signupName}
          choice={state.signupChoice}
          error={state.error}
          pending={registering}
          cookOpen={cookSignupOpen}
          onName={(name) => dispatch({ type: "signupName", name })}
          onChoice={(choice) => dispatch({ type: "signupChoice", choice })}
          onSubmit={() => void submitSignup()}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : null}

      {step === "confirm" && person ? (
        <ConfirmStep
          name={person.name}
          onConfirm={() => dispatch({ type: "confirm" })}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : null}

      {(step === "pin" || step === "done") && person ? (
        <PinStep
          person={person}
          pinPhase={pinPhase}
          digits={digits}
          error={state.error}
          {...pinFeedback({
            digits: digits.length,
            len: pinLength(person.role),
            pinPhase,
            inFlight: pinInFlight,
            error: state.error,
          })}
          onDigit={(d) => dispatch({ type: "digit", d })}
          onErase={() => dispatch({ type: "erase" })}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : null}
    </main>
  );
}
