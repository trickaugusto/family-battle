import { describe, expect, it } from "vitest";

import { buyerOptions, saleBlock, saleConfirmText, stepSalePrice } from "../../lib/ui/auctioneer-view";

const ranking = [
  { participantId: "lu", name: "Tia Lu", balance: 612 },
  { participantId: "leo", name: "Primo Leo", balance: 45 },
  { participantId: "pat", name: "Patrick", balance: 290 },
];

describe("stepSalePrice", () => {
  it("should step by 5 and never go below the start bid", () => {
    expect(stepSalePrice(60, 1, 10)).toBe(65);
    expect(stepSalePrice(60, -1, 10)).toBe(55);
    expect(stepSalePrice(25, -1, 25)).toBe(25);
  });
});

describe("buyerOptions", () => {
  it("should sort buyers by name and flag who cannot afford the price", () => {
    expect(buyerOptions(ranking, 60)).toEqual([
      { participantId: "pat", name: "Patrick", balance: 290, poor: false },
      { participantId: "leo", name: "Primo Leo", balance: 45, poor: true },
      { participantId: "lu", name: "Tia Lu", balance: 612, poor: false },
    ]);
  });
});

describe("saleBlock", () => {
  it("should block without a buyer or when the buyer lacks balance", () => {
    expect(saleBlock(null, 60)).toBe("no_buyer");
    expect(saleBlock({ participantId: "leo", name: "Primo Leo", balance: 45, poor: true }, 60)).toBe(
      "insufficient_balance",
    );
    expect(saleBlock({ participantId: "lu", name: "Tia Lu", balance: 612, poor: false }, 60)).toBeNull();
  });
});

describe("saleConfirmText", () => {
  it("should ask for confirmation naming the gift, the buyer and the price", () => {
    expect(saleConfirmText(7, "Tia Ana", 80)).toBe("Vender Presente nº 7 pra Tia Ana por 80?");
  });
});
