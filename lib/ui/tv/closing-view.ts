import type { AwardKind } from "../../game/awards";
import type { AwardRow, ClosingBalance, ClosingGift, ClosingRead } from "../../server/read/closing";

/** `${n} ${singular}`/`${n} ${plural}` — plural só quando n ≠ 1. */
function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Subtítulo do encerramento, idêntico ao artboard "TV · Encerramento", com o
 * plural certo de presente/revenda ("24 presentes vendidos · 6 revendas";
 * "1 presente vendido · 1 revenda").
 */
export function closingSubtitle(counts: ClosingRead["counts"]): string {
  const sold = plural(counts.sold, "presente vendido", "presentes vendidos");
  const resales = plural(counts.resales, "revenda", "revendas");
  return `Natal 2026 · leilão encerrado · ${sold} · ${resales}`;
}

/**
 * Linha do presente mais caro ("120 moedas · Tia Lu · era um kit de canetas").
 * Sem o nome registrado pelo comprador, só preço e dono. Sem presente, "—".
 */
export function giftLine(topGift: ClosingGift | null): string {
  if (!topGift) return "—";
  const base = `${topGift.price} moedas · ${topGift.buyerName}`;
  return topGift.openedName ? `${base} · era um ${topGift.openedName}` : base;
}

/**
 * Motivo oficial de cada troféu (regras de negócio § Patrocinadores e
 * troféus), por `AwardKind`. É o texto que vai pro `why` na TV.
 */
const OFFICIAL_REASON: Record<AwardKind, string> = {
  best_palate: "Mais acertos no palpite do ingrediente secreto",
  best_bettor: "Maior lucro líquido nas apostas da batalha",
  fair_judge: "Notas mais próximas da média do questionário de cada prato",
};

export interface AwardLine {
  title: string;
  winner: string;
  why: string;
}

/**
 * Troféus para a TV: título oficial, vencedor (ou "Ninguém levou" quando
 * nulo) e o `why` = motivo oficial + " · oferecido por {sponsor}" quando há
 * patrocinador. Mantém a ordem recebida.
 */
export function awardLines(awards: readonly AwardRow[]): AwardLine[] {
  return awards.map((a) => {
    const reason = OFFICIAL_REASON[a.kind];
    return {
      title: a.title,
      winner: a.winnerName ?? "Ninguém levou",
      why: a.sponsorName ? `${reason} · oferecido por ${a.sponsorName}` : reason,
    };
  });
}

/**
 * Título da seção de troféus: só cita os patrocinadores quando ao menos um
 * troféu tem patrocinador; sem nenhum, fica "TROFÉUS OFICIAIS".
 */
export function awardsSectionTitle(awards: readonly AwardRow[]): string {
  const sponsored = awards.some((a) => a.sponsorName);
  return sponsored ? "TROFÉUS OFICIAIS · PRÊMIOS DOS PATROCINADORES" : "TROFÉUS OFICIAIS";
}

export interface BalanceRow {
  name: string;
  coins: string;
}

/** Saldo final de cada pessoa, na ordem recebida (já ranqueada pela leitura). */
export function balanceRows(balances: readonly ClosingBalance[]): BalanceRow[] {
  return balances.map((b) => ({ name: b.name, coins: String(b.balance) }));
}
