import type { Phase } from "../game/types";

export type ChipTone = "lime" | "pink" | "gold";

export interface PanelStage {
  chip: string;
  chipTone: ChipTone;
  stepCount: string;
  nextTitle: string;
  cta: string;
  /** Fase de destino do CTA. */
  to: Phase;
  /** Aviso rosa (pendências); null quando não há. */
  warn: string | null;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Aviso de cozinheiros que ainda não pagaram (null se todos pagaram). */
function unpaidWarn(paidCooks: number, totalCooks: number): string | null {
  const missing = totalCooks - paidCooks;
  if (missing <= 0) return null;
  const who = plural(missing, "cozinheiro ainda não pagou", "cozinheiros ainda não pagaram");
  return `${who}. Quem não pagou vira só come e vota.`;
}

/**
 * Estágio do painel do organizador, derivado da fase real do evento (o canvas
 * é um mock cíclico; aqui a fase manda). Cobre setup→draw_open→draw_closed; a
 * partir de `checkin` o dia roda pelo painel do dia (`DayPanel`), então
 * devolve null. Textos e cores verbatim do canvas "Admin · Painel do evento".
 */
export function panelStage(
  phase: Phase,
  counts: { paidCooks: number; totalCooks: number },
): PanelStage | null {
  if (phase === "setup") {
    return {
      chip: "INSCRIÇÕES ABERTAS",
      chipTone: "lime",
      stepCount: "etapa 1 de 3",
      nextTitle: "Fechar inscrições e liberar o sorteio",
      cta: "Liberar sorteio",
      to: "draw_open",
      warn: unpaidWarn(counts.paidCooks, counts.totalCooks),
    };
  }
  if (phase === "draw_open") {
    return {
      chip: "SORTEIO ABERTO",
      chipTone: "pink",
      stepCount: "etapa 2 de 3",
      nextTitle: "Abrir o dia do evento (check-in)",
      cta: "Começar o evento",
      to: "draw_closed",
      warn: null,
    };
  }
  if (phase === "draw_closed") {
    return {
      chip: "DIA DO EVENTO",
      chipTone: "gold",
      stepCount: "etapa 3 de 3",
      nextTitle: "Ir pro check-in dos pratos",
      cta: "Abrir check-in",
      to: "checkin",
      warn: null,
    };
  }
  return null;
}

export interface ChecklistRow {
  ok: boolean;
  title: string;
  sub: string;
  /** Rota relativa sob /e/[code]/admin/. */
  href: "participantes" | "cadastros";
}

export interface ChecklistInput {
  people: number;
  cooks: number;
  paidCooks: number;
  potReais: number;
  desserts: number;
  dessertMin: number;
}

/**
 * As 2 linhas de "PREPARAÇÃO" com dados reais do evento. "Participantes" e
 * "Inscrições pagas" iam ambas pra /participantes, então viram uma linha só
 * (pessoas + pagamentos), cujo status fica pendente enquanto faltar pagamento.
 * A segunda linha é o pool de sobremesas (→ /cadastros). O leilão entra no
 * Plano 6. Cada linha tem status ✓/! e aponta pra tela correspondente.
 */
export function preparationChecklist(input: ChecklistInput): ChecklistRow[] {
  const everyonePaid = input.paidCooks >= input.cooks && input.cooks > 0;
  return [
    {
      ok: everyonePaid,
      title: "Participantes & inscrições",
      sub: `${input.people} pessoas · ${input.paidCooks} de ${input.cooks} pagaram · pote R$ ${input.potReais}`,
      href: "participantes",
    },
    {
      ok: input.desserts >= input.dessertMin,
      title: "Pool de sobremesas",
      sub: `${input.desserts} cadastradas · mínimo ${input.dessertMin}`,
      href: "cadastros",
    },
  ];
}
