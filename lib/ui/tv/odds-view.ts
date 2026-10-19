import { displayOdd, formatOdd } from "../odds-view";
import type { OddsMarket } from "../../server/read/odds";
import type { Phase, Stage } from "../../game/types";

/**
 * Cena `odds` da TV (lógica derivada pura). Mostra o pote da batalha, o
 * relógio da janela, a turbinada da vez e o top 3 de cada mercado. Estas
 * funções não têm I/O e são testadas em `tests/ui/tv-odds-view.test.ts`.
 */

/** Uma linha do top 3 de um mercado: posição, número da degustação e odd. */
export interface TvTopOption {
  rank: number;
  number: number | null;
  /** Odd formatada ("9,00x"). */
  odd: string;
  /** Turbinada ativa nesta opção agora. */
  boosted: boolean;
}

/**
 * Fora da janela de bônus de coragem: a cena mostra a odd base (sem o reforço
 * do 1º minuto, que vale pro bilhete travado, não pra leitura da grade).
 */
const SETTLED_ELAPSED_MS = 10 * 60 * 1000;

/**
 * Top `n` opções de um mercado pela odd exibida (maior primeiro), com
 * desempate pelo número da degustação (menor primeiro). O default é 3.
 */
export function tvTopOptions(market: OddsMarket, n = 3): TvTopOption[] {
  const marketTotal = market.options.reduce((sum, o) => sum + o.stakedTotal, 0);
  const stage: Stage = market.stage === "final" ? "final" : "qualif";

  const scored = market.options.map((o) => {
    const oddBp = displayOdd({
      marketTotal: Math.max(1, marketTotal),
      optionTotal: Math.max(1, o.stakedTotal),
      slots: market.slots,
      elapsedMs: SETTLED_ELAPSED_MS,
      boosted: o.boosted,
      stage,
    });
    return { oddBp, number: o.dishNumber, boosted: o.boosted };
  });

  scored.sort((a, b) => {
    if (b.oddBp !== a.oddBp) return b.oddBp - a.oddBp;
    // Desempate estável pelo número da degustação (null por último).
    const an = a.number ?? Number.POSITIVE_INFINITY;
    const bn = b.number ?? Number.POSITIVE_INFINITY;
    return an - bn;
  });

  return scored.slice(0, n).map((s, i) => ({
    rank: i + 1,
    number: s.number,
    odd: formatOdd(s.oddBp),
    boosted: s.boosted,
  }));
}

/** Pote da batalha em reais inteiros ("R$ 90"), ou "—" sem pote. */
export function potLine(pot: { potCents: number } | null): string {
  if (!pot) return "—";
  return `R$ ${Math.floor(pot.potCents / 100)}`;
}

/**
 * Relógio "m:ss" até o fechamento da janela. Nunca negativo: parado em "0:00"
 * depois do fechamento.
 */
export function countdown(closesAtMs: number, nowMs: number): string {
  const remainingMs = Math.max(0, closesAtMs - nowMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const WAITING_LABELS: Partial<Record<Phase, string>> = {
  tasting: "Questionário em andamento",
  final_voting: "Voto da final em andamento",
};

/**
 * Nas fases `tasting` e `final_voting` ainda não há janela de aposta: a cena
 * mostra a espera. Devolve null nas fases com janela aberta.
 */
export function waitingLabel(phase: Phase): string | null {
  return WAITING_LABELS[phase] ?? null;
}
