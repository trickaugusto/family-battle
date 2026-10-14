import type { Phase, Role } from "../game/types";

/** Rótulo do papel, sem gênero (como no artboard do admin). */
export function roleLabel(role: Role): "Organizador" | "Cozinheiro" | "Só come e vota" {
  if (role === "admin") return "Organizador";
  if (role === "cook") return "Cozinheiro";
  return "Só come e vota";
}

export interface NowCard {
  title: string;
  sub: string;
  tone: "lime" | "light";
}

/** Card "AGORA" do início, por fase. Textos novos em setup e no fallback. */
export function nowCard(phase: Phase): NowCard {
  if (phase === "setup") {
    return {
      title: "Aguardando o sorteio",
      sub: "O organizador libera o sorteio da sobremesa em breve.",
      tone: "light",
    };
  }
  if (phase === "draw_open") {
    return {
      title: "Sorteio aberto",
      sub: "Sorteie sua sobremesa em segredo. Você tem 1 re-roll.",
      tone: "lime",
    };
  }
  return { title: "Evento em andamento", sub: "Fique de olho na TV.", tone: "light" };
}

/** Os 8 passos "O DIA" do canvas. */
export const TIMELINE = [
  "Sorteio da sobremesa e do ingrediente",
  "Check-in dos pratos",
  "Degustação às cegas e notas",
  "Apostas da classificatória",
  "Revelação dos finalistas",
  "Final: voto e apostas",
  "Grande revelação",
  "Leilão",
] as const;

/** Mapeia a fase pro índice da linha do tempo; -1 antes de draw_open. */
export function timelineIndex(phase: Phase): number {
  switch (phase) {
    case "setup":
      return -1;
    case "draw_open":
      return 0; // Sorteio
    case "draw_closed":
    case "checkin":
      return 1; // Check-in
    case "tasting":
      return 2; // Degustação e notas
    case "qualif_betting":
      return 3; // Apostas da classificatória
    case "qualif_revealed":
      return 4; // Revelação dos finalistas
    case "final_voting":
    case "final_betting":
      return 5; // Final: voto e apostas
    case "grand_reveal":
      return 6; // Grande revelação
    case "auction":
    case "closed":
      return 7; // Leilão
  }
}
