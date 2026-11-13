"use client";

import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { formatOdd } from "../../../../lib/ui/odds-view";
import type { ButtonState } from "../../../../lib/ui/button-state";
import styles from "./apostas.module.css";

export interface ApostasSlipProps {
  selectedOption: string | null;
  slipOddBp: number | null;
  slipPayout: number | null;
  stake: number;
  cta: ButtonState;
  onStep: (delta: number) => void;
  onSubmit: () => void;
}

/**
 * Bilhete em edição (slip): a odd da opção (já com bônus e `driftPct`, D19), o
 * quanto paga (stake × odd), o seletor de stake e o botão
 * de travar — que vira "Travar a 2,10x?" quando o servidor pede reconfirmação.
 */
export function ApostasSlip({
  selectedOption,
  slipOddBp,
  slipPayout,
  stake,
  cta,
  onStep,
  onSubmit,
}: ApostasSlipProps) {
  return (
    <div className={styles.slip}>
      <div className={styles.slipTop}>
        <span>{selectedOption ? "Odd da opção" : "Escolha uma opção"}</span>
        <span className={styles.slipOdd}>{slipOddBp !== null ? formatOdd(slipOddBp) : "—"}</span>
      </div>
      {slipPayout !== null ? (
        <div className={styles.slipExplain}>
          <span className={styles.slipCompare}>Paga {slipPayout} moedas</span>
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
