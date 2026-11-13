import type { AuctionRead, AuctionResale, AuctionSale, RankingRow } from "../../server/read/auction";
import { initialSeenKeys, nextMoment, type AuctionMoment } from "../auction-moment";

/**
 * Cena `auction` da TV (lógica derivada pura). Posição do presente no martelo,
 * a lista única de "VENDAS E REVENDAS" (vendas da casa e revendas da vitrine,
 * intercaladas por tempo), os próximos da fila ("A seguir:") e os mais ricos
 * agora. Sem I/O; testada em `tests/ui/tv-auction-view.test.ts`.
 *
 * As animações "VENDIDO!" e "SEM LANCE..." também tocam na TV (versão grande),
 * pelo diff da leitura (`lastSale`/`lastPass`), sem replay ao recarregar — a
 * detecção reaproveita o módulo puro `../auction-moment` (`nextMoment` +
 * `initialSeenKeys`), aqui empacotada como `tvAuctionMoment`, pura e testável.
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

/** O painel rola (ajuste do ensaio, 26/10); 20 cobre um leilão inteiro de família. */
const DEFAULT_FEED = 20;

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

/** Quantas transações cabem na lista sem rolar (a TV não tem scroll). */
const VISIBLE_TRANSACTIONS = 5;

/**
 * "Últimas transações": as `limit` mais recentes (vendas e revendas
 * intercaladas) e quantas ficaram de fora, pro "+N" no fim da lista.
 */
export function latestTransactions(
  sales: readonly AuctionSale[],
  resales: AuctionRead["resales"],
  limit = VISIBLE_TRANSACTIONS,
): { rows: SalesFeedRow[]; extra: number } {
  const all = salesFeed(sales, resales, Number.POSITIVE_INFINITY);
  return { rows: all.slice(0, limit), extra: Math.max(0, all.length - limit) };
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

/** Leitura mínima que a detecção do momento consome. */
type MomentRead = Pick<AuctionRead, "lastSale" | "lastPass" | "recentSales" | "serverNowMs">;

/** Resultado da detecção: o momento a tocar agora (ou null) e os vistos atualizados. */
export interface TvMomentResult {
  moment: AuctionMoment | null;
  seen: Set<string>;
}

/**
 * Detecção pura do "VENDIDO!"/"SEM LANCE..." pra TV, sem replay. Reaproveita
 * `nextMoment`/`initialSeenKeys` do celular (R12: o diff vem da leitura, não
 * do canal), mas num balde de vistos próprio da TV — a primeira leitura
 * (`seen` nulo) só marca o que já existia como visto e **não** anima; as
 * seguintes tocam cada venda/passe novo uma vez, dentro da janela de 15 s.
 */
export function tvAuctionMoment(read: MomentRead, seen: ReadonlySet<string> | null): TvMomentResult {
  if (seen === null) {
    return { moment: null, seen: new Set(initialSeenKeys(read)) };
  }
  const next = seen instanceof Set ? seen : new Set(seen);
  const moment = nextMoment(read, next);
  if (moment) next.add(moment.key);
  return { moment, seen: next };
}
