import type { AuctionRead, AuctionResale, AuctionSale, RankingRow } from "../../server/read/auction";

/**
 * Cena `auction` da TV (lógica derivada pura). Posição do presente no martelo,
 * a lista única de "VENDAS E REVENDAS" (vendas da casa e revendas da vitrine,
 * intercaladas por tempo), os próximos da fila ("A seguir:") e os mais ricos
 * agora. Sem I/O; testada em `tests/ui/tv-auction-view.test.ts`.
 *
 * Esta cena **não anima**: "VENDIDO!" e "SEM LANCE..." são dos celulares (R12).
 * A TV só mostra o estado presente.
 */

/** "Presente nº {number}", o rótulo que o artboard usa pro item sem nome. */
function giftLabel(number: number): string {
  return `Presente nº ${number}`;
}

/**
 * "presente 7 de 24": o ordinal do presente no martelo. Deriva dos contadores
 * (quantos já saíram da fila, mais 1), travado no total quando a fila esvazia.
 */
export function blockPosition(counts: AuctionRead["counts"]): string {
  const position = Math.min(counts.total, counts.total - counts.queued + 1);
  return `presente ${position} de ${counts.total}`;
}

/** Uma linha da lista "VENDAS E REVENDAS": item, selo, comprador e preço. */
export interface SalesFeedRow {
  item: string;
  /** "VENDA" (presente novo), "REVENDA" (vitrine), "CASA" (admin levou). */
  tag: "VENDA" | "REVENDA" | "CASA" | null;
  buyer: string;
  /** Preço em moedas, só o número ("80"). */
  price: string;
}

const DEFAULT_FEED = 6;

type FeedEntry = { atMs: number; row: SalesFeedRow };

function saleEntry(s: AuctionSale): FeedEntry {
  return {
    atMs: s.soldAtMs,
    row: {
      item: giftLabel(s.number),
      tag: s.toAdmin ? "CASA" : "VENDA",
      buyer: s.buyerName,
      price: String(s.price),
    },
  };
}

function resaleEntry(r: AuctionResale): FeedEntry {
  return {
    atMs: r.atMs,
    row: {
      item: r.name ?? giftLabel(r.number),
      tag: "REVENDA",
      buyer: `${r.buyerName} comprou de ${r.sellerName}`,
      price: String(r.price),
    },
  };
}

/**
 * Uma lista só, intercalada por tempo (mais recente primeiro): vendas da casa
 * e revendas da vitrine. `tag: "CASA"` quando o presente foi pro admin.
 */
export function salesFeed(
  sales: readonly AuctionSale[],
  resales: AuctionRead["resales"],
  limit = DEFAULT_FEED,
): SalesFeedRow[] {
  return [...sales.map(saleEntry), ...resales.map(resaleEntry)]
    .sort((a, b) => b.atMs - a.atMs)
    .slice(0, limit)
    .map((e) => e.row);
}

/** "Presente nº 8", pros próximos da fila ("A seguir:"). */
export function upcomingLabels(upcoming: AuctionRead["upcoming"]): string[] {
  return upcoming.map((u) => giftLabel(u.number));
}

/** Uma linha de "MAIS RICOS AGORA": posição, nome e saldo em moedas. */
export interface RichestRow {
  rank: number;
  name: string;
  coins: string;
}

const DEFAULT_RICHEST = 3;

/** Os `n` mais ricos do ranking (já ordenado pelo servidor), com posição. */
export function richestRows(ranking: readonly RankingRow[], n = DEFAULT_RICHEST): RichestRow[] {
  return ranking.slice(0, n).map((r, i) => ({
    rank: i + 1,
    name: r.name,
    coins: String(r.balance),
  }));
}
