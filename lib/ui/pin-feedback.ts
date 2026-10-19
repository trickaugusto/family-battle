import type { PinPhase } from "./entry-state";

export interface PinFeedbackInput {
  /** Quantos dígitos o PIN já tem. */
  digits: number;
  /** Comprimento esperado do PIN (4 ou 6). */
  len: number;
  /** Fase atual do passo de PIN. */
  pinPhase: PinPhase;
  /** O envio ao servidor está em voo (espelha o `useRef` do fluxo). */
  inFlight: boolean;
  /** Erro devolvido pelo servidor, ou null. */
  error: string | null;
}

export interface PinFeedback {
  /** Mostrar o indicador de espera (pulso + status + teclado desabilitado). */
  busy: boolean;
  /** Texto da região `aria-live`, ou null quando não há o que anunciar. */
  status: string | null;
}

/**
 * Deriva o feedback de espera do passo de PIN (sem JSX, sem I/O). Só é `busy`
 * quando o envio está em voo com um PIN completo, numa fase que de fato envia
 * (`repeat`/`enter`, nunca `create`) e sem erro na tela.
 */
export function pinFeedback({ digits, len, pinPhase, inFlight, error }: PinFeedbackInput): PinFeedback {
  const complete = digits >= len;
  const busy = inFlight && complete && pinPhase !== "create" && error === null;
  return { busy, status: busy ? "Entrando…" : null };
}
