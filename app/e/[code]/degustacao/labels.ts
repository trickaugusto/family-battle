/**
 * Textos do questionário de degustação que dependem do prato. Ficam fora do
 * JSX pra testar o comportamento.
 */

/** Pergunta "fez jus", com o nome da sobremesa sorteada dentro (sem artigo, pra não errar o gênero). */
export function faithfulLabel(dessertName: string | null): string {
  const name = dessertName?.trim();
  return name ? `Parece com a sobremesa sorteada (${name})?` : "Parece com a sobremesa sorteada?";
}

/** Dica do palpite do ingrediente: o palpite não pesa na nota de quem vota, só na do prato via % de acertos. */
export const INGREDIENT_HINT = "+10 moedas se acertar · quanto mais gente acerta, melhor pro prato";
