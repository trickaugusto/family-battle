import type { PotSplit } from "../../game/pot";
import { TIGHT_MAX_DIFF } from "../../game/final";
import type { ResultRow } from "../../server/read/reveal";
import type { Sponsor } from "../../server/read/sponsors";

/** Reais inteiros a partir de centavos ("R$ 80"). */
function reais(cents: number): string {
  return `R$ ${Math.round(cents / 100)}`;
}

/**
 * Chamada própria da cota Master nesta cena (regras de negócio §
 * Patrocinadores): uma linha única no alto. Sem master pago, não sai nada —
 * `masterForMoment` já devolve só pago, mas a view blinda de novo.
 */
export function grandSponsorLine(master: Sponsor | null): string | null {
  if (!master || !master.paid) return null;
  return `A grande revelação é oferecida por ${master.name}`;
}

export interface DuelCard {
  kicker: string;
  number: number | null;
  votes: number | null;
}

/**
 * Os dois finalistas no duelo (stage "final"): rank 1 é o campeão, rank 2 o
 * vice; `votes` é a contagem de votos (`score` das linhas da final). No
 * suspense (step 0) nada do resultado é renderizado — nem número nem votos
 * saem no HTML antes do organizador revelar.
 */
export function duelCards(results: readonly ResultRow[], step: number): DuelCard[] {
  const revealed = step >= 1;
  const champion = finalRow(results, 1);
  const runnerUp = finalRow(results, 2);
  return [
    duelCard(champion, revealed, "CAMPEÃO"),
    duelCard(runnerUp, revealed, "VICE"),
  ];
}

function duelCard(row: ResultRow | undefined, revealed: boolean, wonKicker: string): DuelCard {
  return {
    kicker: revealed ? wonKicker : "FINALISTA",
    number: revealed ? (row?.dishNumber ?? null) : null,
    votes: revealed ? (row?.votes ?? null) : null,
  };
}

/**
 * "LAVADA" quando a diferença de votos passa da margem apertada do núcleo
 * (`TIGHT_MAX_DIFF` em lib/game/final.ts — lido de lá, não inventado); até
 * ela, duelo apertado, sem rótulo.
 */
export function marginLabel(diff: number): string | null {
  return diff > TIGHT_MAX_DIFF ? "LAVADA" : null;
}

export interface PodiumRow {
  pos: number;
  name: string;
  number: number | null;
  dessert: string | null;
  money: string;
  coins: string;
}

/**
 * Pódio: 1º e 2º da final, 3º da classificatória (regras de negócio). Dinheiro
 * só pro 1º e 2º (do `splitPot`); o 3º leva "—". As moedas vêm da tabela do
 * chamador (500/300/150). Sem pote, dinheiro vira em dash.
 */
export function podiumRows(
  results: readonly ResultRow[],
  pot: PotSplit | null,
  coins: readonly number[],
): PodiumRow[] {
  const first = finalRow(results, 1);
  const second = finalRow(results, 2);
  const third = qualifRow(results, 3);
  const money = [pot ? reais(pot.firstCents) : "—", pot ? reais(pot.secondCents) : "—", "—"];
  return [first, second, third].map((row, i) => ({
    pos: i + 1,
    name: row?.authorName ?? "—",
    number: row?.dishNumber ?? null,
    dessert: row?.dessert ?? null,
    money: money[i]!,
    coins: `+${coins[i] ?? 0} moedas`,
  }));
}

export interface AuthorRow {
  number: number | null;
  name: string;
  dessert: string | null;
}

/**
 * Quem fez cada prato (só no último sub-passo). Uma linha por prato distinto,
 * ordenada pelo número de degustação; nome e sobremesa saem de `dish_secrets`
 * + `dishes`, públicos a partir de `grand_reveal`.
 */
export function authorRows(results: readonly ResultRow[]): AuthorRow[] {
  const byDish = new Map<string, AuthorRow>();
  for (const r of results) {
    if (r.authorName === null) continue;
    // Um prato aparece em duas etapas (classificatória e final); junta por
    // número de degustação pra não listar o mesmo autor duas vezes.
    const key = r.dishNumber === null ? `d:${r.dishId}` : `n:${r.dishNumber}`;
    if (!byDish.has(key)) {
      byDish.set(key, { number: r.dishNumber, name: r.authorName, dessert: r.dessert });
    }
  }
  return [...byDish.values()].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
}

function finalRow(results: readonly ResultRow[], rank: number): ResultRow | undefined {
  return results.find((r) => r.stage === "final" && r.rank === rank);
}

function qualifRow(results: readonly ResultRow[], rank: number): ResultRow | undefined {
  return results.find((r) => r.stage === "qualif" && r.rank === rank);
}
