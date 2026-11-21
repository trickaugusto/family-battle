import { describe, expect, it } from "vitest";

import { faithfulLabel, INGREDIENT_HINT } from "../../app/e/[code]/degustacao/labels";

describe("faithfulLabel", () => {
  it("põe o nome da sobremesa sorteada dentro da pergunta", () => {
    expect(faithfulLabel("Pudim de leite")).toBe(
      "Parece com a sobremesa sorteada (Pudim de leite)?",
    );
  });

  it("sem nome, cai na pergunta genérica", () => {
    expect(faithfulLabel(null)).toBe("Parece com a sobremesa sorteada?");
    expect(faithfulLabel("  ")).toBe("Parece com a sobremesa sorteada?");
  });
});

describe("INGREDIENT_HINT", () => {
  it("não diz que o palpite pesa na nota de quem vota", () => {
    expect(INGREDIENT_HINT).not.toMatch(/peso/);
    expect(INGREDIENT_HINT).toContain("+10 moedas se acertar");
  });
});
