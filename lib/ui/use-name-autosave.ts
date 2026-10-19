"use client";

import { useCallback, useEffect, useState } from "react";

import type { NameStatus } from "./gift-name";
import { createNameAutosaver } from "./name-autosaver";

interface Options {
  /** Nome salvo quando o cartão montou (o rascunho começa nele, uma vez só). */
  initial: string | null;
  listed: boolean;
  save: (name: string) => Promise<boolean>;
}

/**
 * "O que tinha dentro?" salva sozinho: 800 ms depois da última tecla, e na
 * hora ao sair do campo (`flush`). O rascunho é local (um refetch nunca
 * sobrescreve o que está sendo digitado). As decisões (espera, fila de
 * salvamentos, último nome salvo) ficam em `createNameAutosaver`, testado.
 */
export function useNameAutosave({ initial, listed, save }: Options) {
  const [draft, setDraft] = useState(initial ?? "");
  const [status, setStatus] = useState<NameStatus>("idle");
  const [saver] = useState(() =>
    createNameAutosaver({ initial, listed, save, onStatus: setStatus }),
  );

  useEffect(() => {
    saver.setListed(listed);
    saver.setSave(save);
  }, [saver, listed, save]);

  useEffect(() => () => saver.dispose(), [saver]);

  const onType = useCallback(
    (value: string): void => {
      setDraft(value);
      saver.type(value);
    },
    [saver],
  );

  const flush = useCallback((): Promise<boolean> => saver.flush(), [saver]);

  return { draft, onType, flush, status };
}
