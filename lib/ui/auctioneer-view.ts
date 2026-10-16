import { START_BID_STEP } from "../game/auction-bids";

export interface BuyerOption {
  participantId: string;
  name: string;
  balance: number;
  /** Saldo menor que o preço: o app bloqueia (vai pro segundo maior lance). */
  poor: boolean;
}

/** −/+ do "Vendido por quanto?": passos de 5, nunca abaixo do lance inicial. */
export function stepSalePrice(price: number, delta: 1 | -1, startBid: number): number {
  return Math.max(startBid, price + delta * START_BID_STEP);
}

/** Lista "Quem levou?" em ordem alfabética, com quem não tem saldo marcado. */
export function buyerOptions(
  ranking: readonly { participantId: string; name: string; balance: number }[],
  price: number,
): BuyerOption[] {
  return [...ranking]
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((r) => ({ ...r, poor: r.balance < price }));
}

export type SaleBlock = "no_buyer" | "insufficient_balance";

/** Bloqueio preventivo do "Vendido!" (o servidor revalida com a carteira travada). */
export function saleBlock(buyer: BuyerOption | null, price: number): SaleBlock | null {
  if (!buyer) return "no_buyer";
  return buyer.balance < price ? "insufficient_balance" : null;
}

export function saleConfirmText(number: number, buyerName: string, price: number): string {
  return `Vender Presente nº ${number} pra ${buyerName} por ${price}?`;
}
