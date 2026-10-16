import type { AuctionPass, AuctionRead, AuctionSale } from "../server/read/auction";
import { celebrationCopy, CELEBRATION_WINDOW_MS, shouldCelebrate } from "./sold-celebration";

/**
 * Momento do leilão que toca em todos os celulares: "VENDIDO!" (venda da
 * casa) ou "SEM LANCE..." (passe). Os dois nascem do diff da leitura do
 * leilão (R12: o canal só avisa). A chave da venda continua sendo o
 * `itemId` (vistos antigos do `localStorage` seguem valendo); a do passe
 * inclui `passCount`, porque o mesmo presente pode passar duas vezes.
 */
export type AuctionMoment =
  | { kind: "sold"; key: string; atMs: number; sale: AuctionSale }
  | { kind: "pass"; key: string; atMs: number; pass: AuctionPass };

export function passSeenKey(p: AuctionPass): string {
  return `pass:${p.itemId}:${p.passCount}`;
}

/** O evento mais recente entre a última venda e o último passe (empate → venda). */
export function latestMoment(lastSale: AuctionSale | null, lastPass: AuctionPass | null): AuctionMoment | null {
  const sold: AuctionMoment | null = lastSale
    ? { kind: "sold", key: lastSale.itemId, atMs: lastSale.soldAtMs, sale: lastSale }
    : null;
  const passed: AuctionMoment | null = lastPass
    ? { kind: "pass", key: passSeenKey(lastPass), atMs: lastPass.passedAtMs, pass: lastPass }
    : null;
  if (!sold || !passed) return sold ?? passed;
  return passed.atMs > sold.atMs ? passed : sold;
}

/** Momento a tocar agora: o mais recente, ainda não visto e dentro da janela de 15 s. */
export function nextMoment(
  read: Pick<AuctionRead, "lastSale" | "lastPass" | "serverNowMs">,
  seen: ReadonlySet<string>,
): AuctionMoment | null {
  const m = latestMoment(read.lastSale, read.lastPass);
  if (!m) return null;
  if (m.kind === "sold") return shouldCelebrate(m.sale, seen, read.serverNowMs) ? m : null;
  if (seen.has(m.key)) return null;
  return read.serverNowMs - m.atMs < CELEBRATION_WINDOW_MS ? m : null;
}

/** Primeira carga: o que já aconteceu fica marcado como visto, sem animar. */
export function initialSeenKeys(read: Pick<AuctionRead, "recentSales" | "lastPass">): string[] {
  const keys = read.recentSales.map((s) => s.itemId);
  return read.lastPass ? [...keys, passSeenKey(read.lastPass)] : keys;
}

export interface PassCopy {
  headline: "SEM LANCE...";
  sub: string;
}

/** Texto da animação triste: volta pro fim da fila ou saiu do leilão. */
export function passCopy(p: AuctionPass): PassCopy {
  const sub = p.removed
    ? `Presente nº ${p.number} saiu do leilão`
    : `Presente nº ${p.number} volta pro fim da fila`;
  return { headline: "SEM LANCE...", sub };
}

/** Texto da região viva (leitor de tela) pro momento. */
export function momentAnnouncement(m: AuctionMoment): string {
  if (m.kind === "sold") {
    const copy = celebrationCopy(m.sale);
    return `${copy.headline} ${copy.sub}`;
  }
  return `Sem lance. ${passCopy(m.pass).sub}`;
}

/** Vibração (Android; iPhone/Safari não vibra): forte na venda, fraquinha no passe. */
export function momentVibration(kind: AuctionMoment["kind"]): number[] {
  return kind === "sold" ? [60, 40, 160] : [30];
}
