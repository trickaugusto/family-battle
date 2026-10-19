import type { AwardKind } from "../game/awards";
import type { Sponsor, SponsorTier } from "../server/read/sponsors";

/** Rótulo de cada cota (regras de negócio § Patrocinadores). */
export const TIER_LABELS: Record<SponsorTier, string> = {
  entrance: "Entrada",
  master: "Master",
  gold: "Ouro",
  silver: "Prata",
};

/** Onde cada cota aparece — texto das regras de negócio, pro painel do admin. */
const TIER_HINTS: Record<SponsorTier, string> = {
  entrance: "Selo embaixo do QR de entrada na TV. Exclusiva: 1 por evento.",
  master: "Tela cheia no celular a cada troca de fase e na grande revelação. Em rodízio.",
  gold: "Carrossel lateral na TV, com logo grande e slogan. Em rodízio.",
  silver: "Logo na faixa de rodapé da TV, o tempo todo. Sem limite.",
};

/** Nome oficial de cada troféu (regras de negócio § Troféus oficiais). */
const AWARD_TITLES: Record<AwardKind, string> = {
  best_palate: "Paladar de ouro",
  best_bettor: "Rei ou rainha da aposta",
  fair_judge: "Jurado justo",
};

/** Onde a cota aparece na TV / no celular. */
export function tierHint(tier: SponsorTier): string {
  return TIER_HINTS[tier];
}

export function awardTitle(kind: AwardKind): string {
  return AWARD_TITLES[kind];
}

/**
 * Vagas de uma cota. Só a Entrada é exclusiva (1 por evento); as demais são
 * ilimitadas. `hint` repete onde a cota aparece, pro aviso do painel.
 */
export function tierSlots(tier: SponsorTier, current: number): { full: boolean; hint: string } {
  const full = tier === "entrance" && current >= 1;
  return { full, hint: TIER_HINTS[tier] };
}

/** Resumo do painel: "4 patrocinadores · 3 pagos". */
export function sponsorsSummaryLine(all: readonly Sponsor[]): string {
  if (all.length === 0) return "Nenhum patrocinador ainda";
  const total = `${all.length} ${all.length === 1 ? "patrocinador" : "patrocinadores"}`;
  const paid = all.filter((s) => s.paid).length;
  return `${total} · ${paid} pagos`;
}
