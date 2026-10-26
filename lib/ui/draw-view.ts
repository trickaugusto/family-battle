export type DrawKind = "dessert" | "ingredient";

export interface DrawStatus {
  canDraw: DrawKind[];
  needsBothDraw: boolean;
  canReroll: boolean;
  /** Já dá pra sair da tela: sobremesa e ingrediente sorteados (o re-roll é opcional). */
  canFinish: boolean;
  done: boolean;
}

/**
 * Estado da tela de sorteio do cozinheiro. O re-roll só aparece depois de os
 * dois tipos saírem (a pessoa vê sobremesa e ingrediente antes de decidir qual
 * trocar), e some depois de usado.
 */
export function drawStatus(input: {
  hasDessert: boolean;
  hasIngredient: boolean;
  rerollUsed: boolean;
}): DrawStatus {
  const canDraw: DrawKind[] = [];
  if (!input.hasDessert) canDraw.push("dessert");
  if (!input.hasIngredient) canDraw.push("ingredient");

  const bothDrawn = input.hasDessert && input.hasIngredient;
  const needsBothDraw = !input.hasDessert && !input.hasIngredient;
  const canReroll = bothDrawn && !input.rerollUsed;
  return { canDraw, needsBothDraw, canReroll, canFinish: bothDrawn, done: bothDrawn && input.rerollUsed };
}
