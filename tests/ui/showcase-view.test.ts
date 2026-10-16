import { describe, expect, it } from "vitest";

import { buyButton, buyErrorText, listButton, stepListPrice } from "../../lib/ui/showcase-view";

describe("buyButton", () => {
  it("should offer buying when the balance covers the price", () => {
    expect(buyButton({ price: 80, mine: false }, 188, "auction")).toEqual({ label: "Comprar", disabled: false });
  });

  it("should block buying without balance, my own gift, and once closed", () => {
    expect(buyButton({ price: 150, mine: false }, 100, "auction")).toEqual({ label: "Sem saldo", disabled: true });
    expect(buyButton({ price: 80, mine: true }, 500, "auction")).toEqual({ label: "Seu", disabled: true });
    expect(buyButton({ price: 80, mine: false }, 500, "closed")).toEqual({ label: "Encerrada", disabled: true });
  });
});

describe("listButton", () => {
  it("should ask for the name before listing", () => {
    expect(listButton("", null)).toEqual({ label: "Diga o que tinha pra anunciar", disabled: true });
    expect(listButton("   ", null).disabled).toBe(true);
  });

  it("should list a registered gift and then update the price", () => {
    expect(listButton("Caneca", null)).toEqual({ label: "Anunciar na vitrine", disabled: false });
    expect(listButton("Caneca", 80)).toEqual({ label: "Na vitrine · atualizar preço", disabled: false });
  });
});

describe("stepListPrice", () => {
  it("should step by 5 with a floor of 10", () => {
    expect(stepListPrice(40, 1)).toBe(45);
    expect(stepListPrice(10, -1)).toBe(10);
  });
});

describe("buyErrorText", () => {
  it("should explain why a purchase failed", () => {
    expect(buyErrorText("not_listed")).toBe("Esse presente não está mais à venda.");
    expect(buyErrorText("insufficient_balance")).toBe("Saldo insuficiente pra essa compra.");
    expect(buyErrorText("own_item")).toBe("Esse presente já é seu.");
  });
});
