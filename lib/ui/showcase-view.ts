import { MIN_PRICE } from "../game/config";

export interface ButtonView {
  label: string;
  disabled: boolean;
}

/** Botão de cada anúncio (bloqueio preventivo; o servidor revalida). */
export function buyButton(listing: { price: number; mine: boolean }, balance: number, phase: string): ButtonView {
  if (phase !== "auction") return { label: "Encerrada", disabled: true };
  if (listing.mine) return { label: "Seu", disabled: true };
  if (listing.price > balance) return { label: "Sem saldo", disabled: true };
  return { label: "Comprar", disabled: false };
}

/** Botão de anunciar do canvas: pede o nome antes; depois vira "atualizar preço". */
export function listButton(name: string, listedPrice: number | null): ButtonView {
  if (name.trim() === "") return { label: "Diga o que tinha pra anunciar", disabled: true };
  if (listedPrice !== null) return { label: "Na vitrine · atualizar preço", disabled: false };
  return { label: "Anunciar na vitrine", disabled: false };
}

/** −/+ do preço na vitrine: passos de 5, mínimo 10, sem teto (D5). */
export function stepListPrice(price: number, delta: 1 | -1): number {
  return Math.max(MIN_PRICE, price + delta * 5);
}

export function buyErrorText(reason: string): string {
  switch (reason) {
    case "not_listed":
    case "not_found":
      return "Esse presente não está mais à venda.";
    case "insufficient_balance":
      return "Saldo insuficiente pra essa compra.";
    case "own_item":
      return "Esse presente já é seu.";
    case "wrong_phase":
      return "A vitrine já fechou.";
    default:
      return "Não deu pra comprar. Tente de novo.";
  }
}
