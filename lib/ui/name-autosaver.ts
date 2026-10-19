import { NAME_AUTOSAVE_MS, nameToSave, type NameStatus } from "./gift-name";

export interface NameAutosaverOptions {
  /** Nome já salvo quando o cartão montou. */
  initial: string | null;
  listed: boolean;
  save: (name: string) => Promise<boolean>;
  onStatus: (status: NameStatus) => void;
}

export interface NameAutosaver {
  /** Nova tecla: guarda o rascunho e reinicia a espera de 800 ms. */
  type(value: string): void;
  /** Salva agora (sair do campo, antes de anunciar). true = nada pendente. */
  flush(): Promise<boolean>;
  setListed(listed: boolean): void;
  setSave(save: (name: string) => Promise<boolean>): void;
  /** Cancela a espera (o cartão saiu da tela). */
  dispose(): void;
}

/**
 * Núcleo do "O que tinha dentro?" salvar sozinho, sem React (testável com
 * relógio falso). O último nome salvo fica aqui (o refetch pode atrasar) e
 * nunca roda dois salvamentos em paralelo: quem chega espera o anterior.
 */
export function createNameAutosaver(opts: NameAutosaverOptions): NameAutosaver {
  let draft = opts.initial ?? "";
  let saved = opts.initial;
  let listed = opts.listed;
  let save = opts.save;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<boolean> | null = null;

  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const run = async (name: string): Promise<boolean> => {
    opts.onStatus("saving");
    const ok = await save(name).catch(() => false);
    if (ok) saved = name;
    opts.onStatus(ok ? "saved" : "error");
    return ok;
  };

  const flush = async (): Promise<boolean> => {
    cancel();
    while (inFlight) await inFlight;
    const name = nameToSave(draft, saved, listed);
    if (name === null) return true;
    const current = run(name);
    inFlight = current;
    try {
      return await current;
    } finally {
      inFlight = null;
    }
  };

  return {
    type(value) {
      draft = value;
      cancel();
      timer = setTimeout(() => void flush(), NAME_AUTOSAVE_MS);
    },
    flush,
    setListed(value) {
      listed = value;
    },
    setSave(value) {
      save = value;
    },
    dispose: cancel,
  };
}
