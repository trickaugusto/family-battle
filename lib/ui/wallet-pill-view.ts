export interface WalletPillView {
  value: string;
  ariaLabel: string;
}

/** Pílula do saldo (link pra carteira): valor visível e nome pro leitor de tela. */
export function walletPillView(balance: number | null): WalletPillView {
  if (balance === null) return { value: "—", ariaLabel: "Abrir carteira" };
  return { value: String(balance), ariaLabel: `Abrir carteira · saldo ${balance} moedas` };
}
