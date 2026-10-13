import { ENTRY_FEE_CENTS } from "./config";

export interface PotSplit {
  potCents: number;
  firstCents: number;
  secondCents: number;
}

/**
 * Pote em dinheiro (só exibido; o pagamento é por Pix, fora do app).
 * Pote = inscrição × cozinheiros pagos (desistentes incluídos). O 2º recebe a
 * própria inscrição de volta; o 1º, todo o resto.
 */
export function splitPot(paidCooks: number, feeCents: number = ENTRY_FEE_CENTS): PotSplit {
  if (!Number.isInteger(paidCooks) || paidCooks < 2) {
    throw new RangeError(`o pote exige 2 cozinheiros pagos ou mais; recebeu ${paidCooks}`);
  }
  if (!Number.isInteger(feeCents) || feeCents <= 0) {
    throw new RangeError(`inscrição inválida: ${feeCents}`);
  }
  const potCents = paidCooks * feeCents;
  return { potCents, firstCents: potCents - feeCents, secondCents: feeCents };
}
