import { MIN_PRICE } from "./config";
import { shuffle, type Rng } from "./rng";
import type { Credit } from "./types";

export interface NewAuctionItem {
  /** "Presente nº N". */
  number: number;
  /** Posição sorteada na fila do leilão. */
  queuePos: number;
}

/** Presentes mistério numerados 1..n, com a ordem da fila sorteada. */
export function createAuctionItems(count: number, startBid: number, rng: Rng): NewAuctionItem[] {
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`quantidade inválida: ${count}`);
  if (!Number.isInteger(startBid) || startBid < MIN_PRICE) {
    throw new RangeError(`lance inicial inválido: ${startBid} (mínimo ${MIN_PRICE})`);
  }
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  const positions = shuffle(numbers, rng);
  return numbers.map((number, i) => ({ number, queuePos: positions[i] as number }));
}

export type SaleError = "invalid_price" | "below_min_bid" | "insufficient_balance";

/** Venda registrada pelo leiloeiro: preço ≥ max(lance inicial, 10) e ≤ saldo. */
export function validateSale(input: { price: number; startBid: number; buyerBalance: number }): SaleError | null {
  if (!Number.isInteger(input.price)) return "invalid_price";
  if (input.price < Math.max(input.startBid, MIN_PRICE)) return "below_min_bid";
  if (input.price > input.buyerBalance) return "insufficient_balance";
  return null;
}

export interface PassResult {
  passCount: number;
  status: "queued" | "removed";
  queuePos: number | null;
}

/** "Sem lance": na 1ª vez vai pro fim da fila; na 2ª sai do leilão. */
export function passItem(input: { passCount: number; maxQueuePos: number }): PassResult {
  const passCount = input.passCount + 1;
  if (passCount >= 2) return { passCount, status: "removed", queuePos: null };
  return { passCount, status: "queued", queuePos: input.maxQueuePos + 1 };
}

export function saleCredit(buyerId: string, price: number): Credit {
  return { participantId: buyerId, amount: -price, reason: "auction_buy" };
}
