import { payout } from "../game/odds";
import { formatOdd } from "./odds-view";
import type { MyBet } from "../server/read/me";
import type { OddsMarket } from "../server/read/odds";

/** Rótulos de cada mercado (aba + descrição), compartilhados entre apostas e home. */
export const MARKET_LABEL: Record<string, { tab: string; desc: string }> = {
  leader: { tab: "Líder", desc: "1º lugar nas notas" },
  runner_up: { tab: "Vice", desc: "2º lugar nas notas" },
  lantern: { tab: "Lanterna", desc: "Último lugar nas notas" },
  controversial: { tab: "Mais polêmico", desc: "Notas mais divididas, do 3º ao penúltimo" },
  duel: { tab: "Duelo", desc: "Quem vence a final" },
  margin: { tab: "Lavada ou apertada", desc: "Apertada = até 2 votos" },
};

/** Rótulo de uma opção: chave (Apertada/Lavada) ou número do prato (#N). */
export function optionLabel(o: { key: string | null; dishNumber: number | null }): string {
  if (o.key) return o.key === "tight" ? "Apertada" : "Lavada";
  return o.dishNumber !== null ? `#${o.dishNumber}` : "?";
}

export interface BetTicketRow {
  marketLabel: string;
  optionLabel: string;
  stake: number;
  oddText: string;
  payout: number;
}

/**
 * Monta as linhas do bilhete somente-leitura: casa cada aposta com o mercado e
 * a opção atuais, usando a odd já travada (`lockedOddBp`, não recalcular).
 * Ignora apostas cujo mercado não está no stage atual (classificatória vs final).
 */
export function buildBetTicket(bets: MyBet[], markets: OddsMarket[]): BetTicketRow[] {
  const marketById = new Map(markets.map((m) => [m.marketId, m]));
  const rows: BetTicketRow[] = [];
  for (const bet of bets) {
    const market = marketById.get(bet.marketId);
    if (!market) continue;
    const option = market.options.find((o) => o.optionId === bet.optionId);
    if (!option) continue;
    rows.push({
      marketLabel: MARKET_LABEL[market.kind]?.tab ?? market.kind,
      optionLabel: optionLabel(option),
      stake: bet.stake,
      oddText: formatOdd(bet.lockedOddBp),
      payout: payout(bet.stake, bet.lockedOddBp),
    });
  }
  return rows;
}
