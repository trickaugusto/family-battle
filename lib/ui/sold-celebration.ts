import type { AuctionSale } from "../server/read/auction";

/** Venda mais velha que isso (relógio do servidor) não anima: quem chegou depois não vê replay. */
export const CELEBRATION_WINDOW_MS = 15_000;

/**
 * Anima o "VENDIDO!" só pra venda recente e ainda não vista neste aparelho.
 * O diff vem da leitura do leilão (`lastSale`), não de dado no canal (R12).
 */
export function shouldCelebrate(
  sale: AuctionSale | null,
  seen: ReadonlySet<string>,
  serverNowMs: number,
): boolean {
  if (!sale) return false;
  if (seen.has(sale.itemId)) return false;
  return serverNowMs - sale.soldAtMs < CELEBRATION_WINDOW_MS;
}

export interface CelebrationCopy {
  headline: "VENDIDO!";
  sub: string;
}

/** Texto da animação: "é seu" pro comprador, o nome do comprador pros outros. */
export function celebrationCopy(sale: AuctionSale): CelebrationCopy {
  const sub = sale.toMe
    ? `Presente nº ${sale.number} é seu por ${sale.price}!`
    : `Presente nº ${sale.number} pra ${sale.buyerName} por ${sale.price}`;
  return { headline: "VENDIDO!", sub };
}
