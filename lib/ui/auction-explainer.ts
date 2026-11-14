import type { Phase } from "../game/types";

/** Roteiro que o admin fala em voz alta antes de abrir o leilão. */
export const AUCTION_EXPLAINER = {
  title: "Explicar a dinâmica do leilão",
  points: [
    "Todo mundo ganha +100 moedas pra gastar, e o saldo aparece no app.",
    "Os presentes são mistério: nem o leiloeiro sabe o que tem dentro.",
    "O lance é no grito, e o leiloeiro registra quem levou.",
    "Depois de aberto, a vitrine mostra foto e preço livre pra revender o presente.",
    "No fim do leilão as moedas zeram: gaste tudo!",
  ],
} as const;

/** O cartão aparece na grande revelação, antes do botão "Iniciar leilão". */
export function showAuctionExplainer(phase: Phase): boolean {
  return phase === "grand_reveal";
}
