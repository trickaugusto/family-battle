import { payout } from "../../../../lib/game/odds";
import { buttonState, type ButtonState } from "../../../../lib/ui/button-state";

export interface ApostasCtaInput {
  /** Opção escolhida no mercado atual, ou null se nada foi tocado. */
  selectedOption: string | null;
  /** Feedback preventivo: saldo não cobre o stake (ver canPlaceBet). */
  insufficient: boolean;
  /** Odd já cotada com o stake e o bônus, ou null enquanto não há opção. */
  slipOddBp: number | null;
  /** Moedas apostadas. */
  stake: number;
}

/**
 * Rótulo ocioso do botão principal de apostas (sem JSX, sem I/O). Decide entre
 * convidar a tocar numa opção, avisar saldo insuficiente ou mostrar o payout.
 */
export function apostasCtaLabel({ selectedOption, insufficient, slipOddBp, stake }: ApostasCtaInput): string {
  if (!selectedOption) return "Toque numa opção";
  if (insufficient) return "Saldo insuficiente";
  if (slipOddBp === null) return "Toque numa opção";
  return `Travar aposta · paga ${payout(stake, slipOddBp)}`;
}

/**
 * Estado visual completo do botão principal, derivado por `buttonState`. O
 * `disabled` carrega tanto o `pending` do useTransition quanto o feedback
 * preventivo (sem opção ou saldo insuficiente), preservando o comportamento
 * existente de "Saldo insuficiente".
 */
export function apostasCtaState(input: ApostasCtaInput & { pending: boolean }): ButtonState {
  const blocked = !input.selectedOption || input.insufficient;
  return buttonState({
    pending: input.pending,
    idleLabel: apostasCtaLabel(input),
    disabled: blocked,
  });
}
