import { displayOdd, formatOdd } from "../odds-view";
import type { OddsMarket, OddsOption } from "../../server/read/odds";
import type { Phase, Stage } from "../../game/types";

/**
 * Cena `odds` da TV (lógica derivada pura). Mostra o pote da batalha, o
 * relógio da janela, a turbinada da vez e o top 3 de cada mercado. Estas
 * funções não têm I/O e são testadas em `tests/ui/tv-odds-view.test.ts`.
 */

/** Uma linha do top 3 de um mercado: posição, número da degustação e odd. */
export interface TvTopOption {
  rank: number;
  /** Id da opção, pra o cliente rastrear a leitura anterior e a seta ↑/↓. */
  optionId: string;
  number: number | null;
  /** Rótulo pronto da opção ("#3" pra prato, "Apertada"/"Lavada" pra margem). */
  label: string;
  /** Odd formatada ("9,00x"). */
  odd: string;
  /** Odd exibida em pontos-base (pra comparar com a leitura anterior). */
  oddBp: number;
  /** Turbinada ativa nesta opção agora. */
  boosted: boolean;
}

/** Rótulos das chaves do mercado de margem (ver `TIGHT_MAX_DIFF` em `lib/game/final.ts`). */
const MARGIN_LABELS: Record<string, string> = {
  tight: "Apertada",
  blowout: "Lavada",
};

/**
 * Rótulo de uma opção na grade. Opção de prato vira o número da degustação
 * ("#3", "#—" sem número); opção de margem vira o nome da chave
 * ("Apertada"/"Lavada"), já que `margin` não tem prato.
 */
export function optionLabel(option: OddsOption): string {
  if (option.key !== null) {
    return MARGIN_LABELS[option.key] ?? option.key;
  }
  return `#${option.dishNumber ?? "—"}`;
}

/**
 * Fora da janela de bônus de coragem: a cena mostra a odd base (sem o reforço
 * do 1º minuto, que vale pro bilhete travado, não pra leitura da grade).
 */
const SETTLED_ELAPSED_MS = 10 * 60 * 1000;

/**
 * Top `n` opções de um mercado pelos favoritos: maior total apostado primeiro
 * (como o design da TV, que destaca em quem a família está apostando), com
 * desempate pelo número da degustação (menor primeiro). O default é 3. A odd é
 * calculada e exibida em cada linha, mas não decide a ordem — num mercado
 * pari-mutuel o favorito tem a menor odd, então ordenar por odd mostraria os
 * azarões. O drift (D19) oscila a odd exibida sem mexer no ranking.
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
      driftPct: o.driftPct,
    });
    return { oddBp, stakedTotal: o.stakedTotal, optionId: o.optionId, number: o.dishNumber, label: optionLabel(o), boosted: o.boosted };
  });

  scored.sort((a, b) => {
    if (b.stakedTotal !== a.stakedTotal) return b.stakedTotal - a.stakedTotal;
    // Desempate estável pelo número da degustação (null por último).
    const an = a.number ?? Number.POSITIVE_INFINITY;
    const bn = b.number ?? Number.POSITIVE_INFINITY;
    return an - bn;
  });

  return scored.slice(0, n).map((s, i) => ({
    rank: i + 1,
    optionId: s.optionId,
    number: s.number,
    label: s.label,
    odd: formatOdd(s.oddBp),
    oddBp: s.oddBp,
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

/**
 * Contador de progresso das telas de espera: quantos já responderam, de
 * quantos, e quantos faltam. "faltam" nunca é negativo (se `voted` passar do
 * `total`, por corrida de contagem, cai pra zero).
 */
export function progressLine(voted: number, total: number): string {
  const missing = Math.max(0, total - voted);
  return `${voted} de ${total} já responderam · faltam ${missing}`;
}

/**
 * Todos já responderam: a tela de espera troca pro estado de concluído
 * ("Todo mundo respondeu ✓"). Só vale com um universo não vazio (`total > 0`);
 * sem gente contada, a espera segue em aberto.
 */
export function waitingDone(voted: number, total: number): boolean {
  return total > 0 && voted >= total;
}

/** Fases em que existe janela de aposta (as outras só mostram espera/odds liquidadas). */
const BETTING_PHASES: Partial<Record<Phase, true>> = {
  qualif_betting: true,
  final_betting: true,
};

/**
 * A janela de apostas fechou mas a fase ainda é de aposta: a TV troca pra tela
 * "APOSTAS FECHADAS". Só vale nas fases de aposta e com um `closesAtMs`
 * conhecido já no passado.
 */
export function bettingClosed(phase: Phase, closesAtMs: number | null, nowMs: number): boolean {
  if (!BETTING_PHASES[phase]) return false;
  if (closesAtMs === null) return false;
  return nowMs >= closesAtMs;
}

/**
 * Direção da seta ao lado da odd: "up" quando subiu, "down" quando caiu em
 * relação à leitura anterior. Null na primeira leitura (`prevBp` nulo) ou sem
 * mudança — nada de seta. Compara pontos-base inteiros, sem tolerância.
 */
export function oddTrend(prevBp: number | null, nextBp: number): "up" | "down" | null {
  if (prevBp === null || prevBp === nextBp) return null;
  return nextBp > prevBp ? "up" : "down";
}

/**
 * Aviso grande e passageiro quando o degrau do bônus de coragem cai
 * (30→20→10→0, ver `courageBonusPct`). Null quando o degrau não mudou ou subiu
 * (não acontece no relógio real). Ao chegar a 0, anuncia o fim; nos outros
 * degraus, o novo valor.
 */
export function courageDropNotice(prevPct: number, nextPct: number): string | null {
  if (nextPct >= prevPct) return null;
  if (nextPct === 0) return "Acabou o bônus de coragem";
  return `Bônus de coragem caiu pra ${nextPct}%`;
}

/**
 * Ids das opções que acabaram de virar turbinadas: estão em `next` mas não
 * estavam em `prev` (ambos listas de optionIds turbinados agora). Preserva a
 * ordem de `next`. Vazio quando nada entrou (inclusive quando turbinadas só
 * terminaram).
 */
export function newlyBoosted(prev: string[], next: string[]): string[] {
  const before = new Set(prev);
  return next.filter((id) => !before.has(id));
}

/** Linha "AO VIVO" do topo da grade, pela etapa da janela aberta. */
export function liveLabel(stage: Stage): string {
  return stage === "final" ? "AO VIVO · Apostas da final" : "AO VIVO · Apostas da classificatória";
}

/**
 * Rodapé do cartão do mercado: vagas e, só quando a TV corta a lista,
 * "top 3" (num mercado de 2 opções todas já estão na tela).
 */
export function marketFootLabel(slots: number, optionCount: number): string {
  const vagas = slots > 1 ? `${slots} vagas` : "1 vaga";
  return optionCount > 3 ? `${vagas} · top 3` : vagas;
}

/** A faixa do bônus de coragem só aparece enquanto ele vale alguma coisa. */
export function showCourageBanner(bonusPct: number): boolean {
  return bonusPct > 0;
}
