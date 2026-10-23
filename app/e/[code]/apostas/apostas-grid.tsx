"use client";

import type { Stage } from "../../../../lib/game/types";
import type { OddsOption } from "../../../../lib/server/read/odds";
import { displayOdd, formatOdd } from "../../../../lib/ui/odds-view";
import { optionLabel } from "../../../../lib/ui/bet-ticket-view";
import type { OddTrend } from "../../../../lib/ui/odd-trend";
import styles from "./apostas.module.css";

const TREND_GLYPH: Record<Exclude<OddTrend, "flat">, string> = { up: "↑", down: "↓" };
const TREND_WORD: Record<Exclude<OddTrend, "flat">, string> = { up: "subindo", down: "caindo" };

export interface ApostasGridProps {
  options: OddsOption[];
  marketTotal: number;
  slots: number;
  elapsedMs: number;
  stage: Stage;
  selectedOption: string | null;
  alreadyBet: boolean;
  trends: ReadonlyMap<string, OddTrend>;
  onSelect: (optionId: string) => void;
}

/**
 * Grade de opções do mercado atual. A odd exibida usa o `driftPct` de cada
 * opção (D19), igual ao que o servidor trava. Mostra a seta ↑/↓ por ~2 s quando
 * a odd muda e a turbinada pulsa (respeitando prefers-reduced-motion no CSS).
 */
export function ApostasGrid({
  options,
  marketTotal,
  slots,
  elapsedMs,
  stage,
  selectedOption,
  alreadyBet,
  trends,
  onSelect,
}: ApostasGridProps) {
  return (
    <div className={styles.grid}>
      {options.map((o) => {
        const oddBp = displayOdd({
          marketTotal,
          optionTotal: o.stakedTotal,
          slots,
          elapsedMs,
          boosted: o.boosted,
          stage,
          driftPct: o.driftPct,
        });
        const trend = trends.get(o.optionId) ?? "flat";
        const oddLabel =
          trend === "flat" ? `odd ${formatOdd(oddBp)}` : `odd ${formatOdd(oddBp)}, ${TREND_WORD[trend]}`;
        return (
          <button
            key={o.optionId}
            type="button"
            disabled={alreadyBet}
            className={`${styles.optCard} ${selectedOption === o.optionId ? styles.optSelected : ""} ${o.boosted ? styles.optBoosted : ""}`}
            aria-label={`${optionLabel(o)}, ${oddLabel}`}
            onClick={() => onSelect(o.optionId)}
          >
            <span className={styles.optLabel}>{optionLabel(o)}</span>
            <span className={styles.optOdd}>
              {formatOdd(oddBp)}
              {trend !== "flat" ? (
                <span className={`${styles.trend} ${trend === "up" ? styles.trendUp : styles.trendDown}`} aria-hidden="true">
                  {TREND_GLYPH[trend]}
                </span>
              ) : null}
            </span>
            {o.boosted ? <span className={styles.turbo}>TURBO</span> : null}
          </button>
        );
      })}
    </div>
  );
}
