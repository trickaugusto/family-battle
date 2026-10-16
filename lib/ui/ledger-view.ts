import type { LedgerReason } from "../game/types";

/** Rótulo humano de cada motivo do extrato (carteira). */
export function ledgerLabel(reason: string): string {
  const labels: Record<LedgerReason, string> = {
    start: "Início do evento",
    organize: "Organização",
    cook: "Prato confirmado",
    vote: "Questionário respondido",
    podium: "Pódio da batalha",
    bet_stake: "Aposta",
    bet_win: "Aposta certa",
    commission: "Comissão de torcida",
    ingredient_hit: "Palpites do ingrediente",
    auction_bonus: "Início do leilão",
    auction_buy: "Compra no leilão",
    resale_buy: "Compra na vitrine",
    resale_sell: "Venda na vitrine",
  };
  return labels[reason as LedgerReason] ?? reason;
}

export type LedgerFilter = "all" | "gains" | "spends";

/** Mantém a linha do extrato conforme o filtro ativo. */
export function keepEntry(amount: number, filter: LedgerFilter): boolean {
  if (filter === "gains") return amount > 0;
  if (filter === "spends") return amount < 0;
  return true;
}
