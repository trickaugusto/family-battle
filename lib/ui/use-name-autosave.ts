"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { NAME_AUTOSAVE_MS, nameToSave, type NameStatus } from "./gift-name";

interface Options {
  /** Nome salvo quando o cartão montou (o rascunho começa nele, uma vez só). */
  initial: string | null;
  listed: boolean;
  save: (name: string) => Promise<boolean>;
}

/**
 * "O que tinha dentro?" salva sozinho: 800 ms depois da última tecla, e na
 * hora ao sair do campo (`flush`). O rascunho é local (um refetch nunca
 * sobrescreve o que está sendo digitado) e o último nome salvo também
 * (o refetch pode atrasar). Nunca dois salvamentos em paralelo.
 */
export function useNameAutosave({ initial, listed, save }: Options) {
  const [draft, setDraft] = useState(initial ?? "");
  const [status, setStatus] = useState<NameStatus>("idle");
  const draftRef = useRef(initial ?? "");
  const savedRef = useRef<string | null>(initial);
  const timer = useRef<number | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const latest = useRef({ listed, save });
  useEffect(() => {
    latest.current = { listed, save };
  }, [listed, save]);

  const cancelTimer = useCallback((): void => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const commit = useCallback(async (): Promise<boolean> => {
    cancelTimer();
    while (inFlight.current) await inFlight.current;
    const name = nameToSave(draftRef.current, savedRef.current, latest.current.listed);
    if (name === null) return true;
    setStatus("saving");
    const run = latest.current
      .save(name)
      .catch(() => false)
      .then((ok) => {
        if (ok) savedRef.current = name;
        setStatus(ok ? "saved" : "error");
        return ok;
      });
    inFlight.current = run;
    try {
      return await run;
    } finally {
      inFlight.current = null;
    }
  }, [cancelTimer]);

  const onType = useCallback(
    (value: string): void => {
      draftRef.current = value;
      setDraft(value);
      cancelTimer();
      timer.current = window.setTimeout(() => void commit(), NAME_AUTOSAVE_MS);
    },
    [cancelTimer, commit],
  );

  useEffect(() => cancelTimer, [cancelTimer]);

  return { draft, onType, flush: commit, status };
}
