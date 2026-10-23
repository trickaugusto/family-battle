import type { PotSplit } from "../../game/pot";
import type { ResultRow } from "../../server/read/reveal";
import { revealView } from "../reveal-view";

/** Reais inteiros a partir de centavos ("R$ 90"). */
function reais(cents: number): string {
  return `R$ ${Math.round(cents / 100)}`;
}

/** Nota média da classificatória em pt-BR com 2 casas ("4,62"); null vira "—". */
function formatScore(score: number | null): string {
  return score === null ? "—" : score.toFixed(2).replace(".", ",");
}

/**
 * Título da cena por sub-passo, lido de `revealView("qualif_revealed", step)`
 * (não há outra fonte): no suspense pergunta, revelado afirma.
 */
export function finalistsHeadline(step: number): string {
  const view = revealView("qualif_revealed", step);
  const revealed = view ? view.isLast || view.label === "Finalistas" : false;
  return revealed ? "Os finalistas são" : "Quem vai pra final?";
}

export interface FinalistCard {
  label: string;
  number: number | null;
  score: string;
  /** Foto da sobremesa (URL assinada) quando revelada; null no suspense. */
  photoUrl: string | null;
}

/**
 * Os dois finalistas (rank 1 e 2 da classificatória), rotulados "FINALISTA 1/2".
 * No passo de suspense (step 0) o número, a nota e a foto **não** saem no HTML —
 * a TV é uma tela só, então esconder não basta: o dado nem é renderizado antes
 * da hora.
 */
export function finalistCards(results: readonly ResultRow[], step: number): FinalistCard[] {
  const revealed = step >= 1;
  const top = results
    .filter((r) => r.rank === 1 || r.rank === 2)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .slice(0, 2);
  return [0, 1].map((i) => {
    const r = top[i];
    return {
      label: `FINALISTA ${i + 1}`,
      number: revealed ? (r?.dishNumber ?? null) : null,
      score: revealed ? `nota ${formatScore(r?.score ?? null)}` : "nota secreta",
      photoUrl: revealed ? (r?.photoUrl ?? null) : null,
    };
  });
}

/**
 * As três linhas do pote do artboard, do `splitPot` (centavos → reais). Sem
 * pote (menos de 2 cozinheiros pagos), tudo vira em dash.
 */
export function potLines(pot: PotSplit | null): string[] {
  if (!pot) return ["Pote —", "1º —", "2º —"];
  return [
    `Pote ${reais(pot.potCents)}`,
    `1º ${reais(pot.firstCents)}`,
    `2º ${reais(pot.secondCents)} (inscrição de volta)`,
  ];
}
