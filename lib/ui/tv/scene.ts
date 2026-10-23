import type { Phase } from "../../game/types";

/**
 * Qual das seis cenas da TV mostrar, derivada só da fase. O shell
 * (`app/tv/[code]/tv-shell.tsx`) usa isto pra escolher a pasta de cena; cada
 * cena é dona do seu próprio sub-estado (ex.: `revealStep`).
 */
export type TvSceneName = "entrance" | "odds" | "finalists" | "grand" | "auction" | "closing";

const SCENE_BY_PHASE: Record<Phase, TvSceneName> = {
  setup: "entrance",
  draw_open: "entrance",
  draw_closed: "entrance",
  checkin: "entrance",
  tasting: "odds",
  qualif_betting: "odds",
  qualif_revealed: "finalists",
  final_voting: "odds",
  final_betting: "odds",
  grand_reveal: "grand",
  auction: "auction",
  closed: "closing",
};

/** A cena da TV pra uma fase. Total sobre as 12 fases de `PHASES`. */
export function tvScene(phase: Phase): TvSceneName {
  return SCENE_BY_PHASE[phase];
}

/**
 * Se a faixa prata e o carrossel ouro aparecem nesta cena. As duas revelações
 * são cena limpa (spec §6.11): nada de chrome por cima do suspense.
 */
export function showsSponsorChrome(scene: TvSceneName): boolean {
  return scene !== "finalists" && scene !== "grand";
}
