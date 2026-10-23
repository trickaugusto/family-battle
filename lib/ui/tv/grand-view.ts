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
  /** Foto da sobremesa (URL assinada) quando o cozinheiro subiu; senão null. */
  photoUrl: string | null;
}

/**
 * Pódio: 1º e 2º da final, 3º da classificatória (regras de negócio). Dinheiro
 * só pro 1º e 2º (do `splitPot`); o 3º leva "—". As moedas vêm da tabela do
 * chamador (500/300/150). Sem pote, dinheiro vira em dash. A foto da sobremesa
 * acompanha cada linha quando existe.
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
    photoUrl: row?.photoUrl ?? null,
  }));
}

function finalRow(results: readonly ResultRow[], rank: number): ResultRow | undefined {
  return results.find((r) => r.stage === "final" && r.rank === rank);
}

function qualifRow(results: readonly ResultRow[], rank: number): ResultRow | undefined {
  return results.find((r) => r.stage === "qualif" && r.rank === rank);
}

/** Votos no cartão do duelo: "?" no suspense, singular só pra 1. */
export function duelVotesLabel(votes: number | null): string {
  if (votes === null) return "? votos";
  return votes === 1 ? "1 voto" : `${votes} votos`;
}
