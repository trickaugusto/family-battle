import { MIN_PRICE } from "./config";
import { compareIds } from "./stats";
import type { Credit, Phase } from "./types";

export type ListingError = "wrong_phase" | "not_owner" | "not_registered" | "invalid_price";

export interface ListingInput {
  actorId: string;
  ownerId: string;
  openedName: string | null;
  phase: Phase;
  price: number;
}

const validPrice = (price: number): boolean => Number.isInteger(price) && price >= MIN_PRICE;

/** Anunciar (ou mudar o preço): só o dono, com o presente registrado, durante o leilão. */
export function validateListing(input: ListingInput): ListingError | null {
  if (input.phase !== "auction") return "wrong_phase";
  if (input.actorId !== input.ownerId) return "not_owner";
  if (input.openedName === null || input.openedName.trim() === "") return "not_registered";
  if (!validPrice(input.price)) return "invalid_price";
  return null;
}

export type PurchaseError = "wrong_phase" | "not_listed" | "own_item" | "price_changed" | "insufficient_balance";

export interface PurchaseInput {
  buyerId: string;
  ownerId: string;
  /** null = fora da vitrine (inclusive porque alguém acabou de comprar). */
  listedPrice: number | null;
  /** Preço que o comprador viu e confirmou. */
  expectedPrice: number;
  buyerBalance: number;
  phase: Phase;
}

/** Compra na vitrine, validada com o item e as carteiras já travados. */
export function validatePurchase(input: PurchaseInput): PurchaseError | null {
  if (input.phase !== "auction") return "wrong_phase";
  if (input.listedPrice === null) return "not_listed";
  if (input.buyerId === input.ownerId) return "own_item";
  if (input.listedPrice !== input.expectedPrice) return "price_changed";
  if (input.listedPrice > input.buyerBalance) return "insufficient_balance";
  return null;
}

/** Débito no comprador e crédito no vendedor, no mesmo valor. */
export function resaleCredits(input: { buyerId: string; sellerId: string; price: number }): [Credit, Credit] {
  return [
    { participantId: input.buyerId, amount: -input.price, reason: "resale_buy" },
    { participantId: input.sellerId, amount: input.price, reason: "resale_sell" },
  ];
}

/** Ordem de travamento das duas carteiras (por id), pra evitar deadlock. */
export function walletLockOrder(a: string, b: string): [string, string] {
  return compareIds(a, b) <= 0 ? [a, b] : [b, a];
}
