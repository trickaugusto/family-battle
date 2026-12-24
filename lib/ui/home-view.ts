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

/**
 * Card "AGORA" do início, por fase. `drawDone` só vale pro cozinheiro em
 * `draw_open`: quando ele já sorteou os dois, o texto para de pedir pra
 * sortear (default false, pra não afetar quem não é cozinheiro). `isFinalist`
 * troca o card das fases da final: o finalista não vota nem aposta, então vê
 * um estado "você está na final" em vez do call genérico (default false).
 */
export function nowCard(phase: Phase, drawDone = false, isFinalist = false): NowCard {
  if (isFinalist && (phase === "final_voting" || phase === "final_betting")) {
    return {
      title: "Você está na final",
      sub: "Finalistas não votam nem apostam na final — relaxa e deixa com a família.",
      tone: "lime",
    };
  }
  if (phase === "setup") {
    return {
      title: "Aguardando o sorteio",
      sub: "O organizador libera o sorteio da sobremesa em breve.",
      tone: "light",
    };
  }
  if (phase === "draw_open") {
    if (drawDone) {
      return {
        title: "Sorteio feito",
        sub: "Guarde segredo até a degustação. É só esperar o organizador fechar o sorteio.",
        tone: "light",
      };
    }
    return {
      title: "Sorteio aberto",
      sub: "Sorteie sua sobremesa em segredo. Você tem 1 re-roll.",
      tone: "lime",
    };
  }
  // O sorteio pode fechar na véspera (pra cozinheiro já mandar a foto): o card
  // não pode falar de check-in acontecendo antes do dia do evento.
  if (phase === "draw_closed") {
    return {
      title: "Sorteio fechado",
      sub: "Cozinheiros: hora de preparar o prato e mandar a foto. O check-in abre no dia do evento.",
      tone: "light",
    };
  }
  if (phase === "checkin") {
    return {
      title: "Check-in dos pratos",
      sub: "O organizador está confirmando quem chegou. A degustação começa já já.",
      tone: "light",
    };
  }
  if (phase === "tasting") {
    return {
      title: "Prove e dê notas",
      sub: "4 notas por prato e o palpite do ingrediente. +20 moedas, +10 por acerto.",
      tone: "light",
    };
  }
  if (phase === "qualif_betting") {
    return {
      title: "Apostas abertas",
      sub: "Notas fechadas. Aposte cedo e ganhe o bônus de coragem.",
      tone: "lime",
    };
  }
  if (phase === "qualif_revealed") {
    return { title: "Olha a TV", sub: "Os finalistas estão sendo revelados agora.", tone: "lime" };
  }
  if (phase === "grand_reveal") {
    return { title: "Olha a TV", sub: "O campeão e quem fez cada prato aparecem agora.", tone: "lime" };
  }
  if (phase === "final_voting") {
    return { title: "A final começou", sub: "Vote no seu preferido; depois abrem as apostas.", tone: "lime" };
  }
  if (phase === "final_betting") {
    return { title: "Apostas da final", sub: "Duelo e Lavada ou apertada. A janela fecha logo.", tone: "lime" };
  }
  if (phase === "auction") {
    return { title: "Leilão rolando", sub: "Presentes mistério no martelo. Bora dar lance!", tone: "lime" };
  }
  if (phase === "closed") {
    return { title: "Evento encerrado", sub: "Obrigado por jogar!", tone: "light" };
  }
  return { title: "Evento em andamento", sub: "Fique de olho na revelação.", tone: "light" };
}

export interface HomeCta {
  label: string;
  /** Segmento da rota sob /e/[code]/. */
  href: string;
}

/**
 * Ação principal da home por fase do dia (null nas revelações: olha a TV).
 * O finalista não tem CTA de espectador nas fases da final — ele não vota nem
 * aposta (default false mantém o comportamento de todos os outros).
 */
export function homeCta(phase: Phase, isFinalist = false): HomeCta | null {
  if (isFinalist && (phase === "final_voting" || phase === "final_betting")) {
    return null;
  }
  switch (phase) {
    case "tasting":
      return { label: "Responder", href: "degustacao" };
    case "qualif_betting":
    case "final_betting":
      return { label: "Apostar", href: "apostas" };
    case "final_voting":
      return { label: "Ir pra final", href: "final" };
    case "auction":
      return { label: "Ir pro leilão", href: "leilao" };
    case "closed":
      return { label: "Meus presentes", href: "vitrine" };
    default:
      return null;
  }
}

export interface DishRatingScores {
  tasty: number;
  looks: number;
  creative: number;
  faithful: number;
  ingredientGuess: number;
}

/** Uma nota completa exige as 4 perguntas e o palpite preenchidos (>0). */
export function isDishRatingComplete(r: DishRatingScores): boolean {
  return r.tasty > 0 && r.looks > 0 && r.creative > 0 && r.faithful > 0 && r.ingredientGuess > 0;
}

/**
 * Questionário da degustação enviado: há pratos pra avaliar e todos têm uma
 * nota gravada e completa. Espelha a regra `allSaved` da degustacao-view, agora
 * pura e reutilizável pela home.
 */
export function tastingDone(
  dishes: { dishId: string }[],
  ratings: (DishRatingScores & { dishId: string })[],
): boolean {
  if (dishes.length === 0) return false;
  const byDish = new Map(ratings.map((r) => [r.dishId, r]));
  return dishes.every((d) => {
    const r = byDish.get(d.dishId);
    return r !== undefined && isDishRatingComplete(r);
  });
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

/** O card "Foto da sua sobremesa" some a partir do leilão (a foto já foi usada). */
export function dishPhotoVisible(phase: Phase): boolean {
  return phase !== "auction" && phase !== "closed";
}
