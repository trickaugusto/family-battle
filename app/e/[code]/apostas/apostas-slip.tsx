"use client";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { formatOdd, type SlipOddComparison } from "../../../../lib/ui/odds-view";
import type { ButtonState } from "../../../../lib/ui/button-state";
import styles from "./apostas.module.css";

export interface ApostasSlipProps {
  selectedOption: string | null;
  slipOddBp: number | null;
  slipOdds: SlipOddComparison | null;
  stake: number;
  cta: ButtonState;
  onStep: (delta: number) => void;
  onSubmit: () => void;
}

/**
 * Bilhete em edição (slip): a odd já com a sua aposta (com `driftPct`, D19), a
 * comparação "Odd agora X → com a sua aposta Y", o seletor de stake e o botão
 * de travar — que vira "Travar a 2,10x?" quando o servidor pede reconfirmação.
 */
export function ApostasSlip({
  selectedOption,
  slipOddBp,
  slipOdds,
  stake,
  cta,
  onStep,
  onSubmit,
}: ApostasSlipProps) {
  return (
    <div className={styles.slip}>
      <div className={styles.slipTop}>
        <span>{selectedOption ? "Odd já com a sua aposta e o bônus" : "Escolha uma opção"}</span>
        <span className={styles.slipOdd}>{slipOddBp !== null ? formatOdd(slipOddBp) : "—"}</span>
      </div>
      {slipOdds ? (
        <div className={styles.slipExplain}>
          <span className={styles.slipCompare}>
            Odd agora {formatOdd(slipOdds.listOddBp)} → com a sua aposta {formatOdd(slipOdds.stakedOddBp)}
          </span>
          <span className={styles.slipHint}>Sua aposta entra no pote; quanto mais você põe, menor a sua odd.</span>
        </div>
      ) : null}
      <div className={styles.stepper}>
        <button type="button" aria-label="Diminuir aposta" onClick={() => onStep(-10)}>
          −
        </button>
        <span className={styles.stake}>
          {stake}
          <small>moedas · 10 a 100</small>
        </span>
        <button type="button" aria-label="Aumentar aposta" onClick={() => onStep(10)}>
          +
        </button>
      </div>
      <button
        type="button"
        className={`${styles.cta} ${actionButtonClass}`}
        disabled={cta.disabled}
        aria-busy={cta.busy}
        onClick={onSubmit}
      >
        {cta.label}
        {cta.busy ? <ButtonSpinner /> : null}
      </button>
    </div>
  );
}
