import { minDessertPool, minIngredientPool } from "./draw";
import { PHASES, type Phase } from "./types";

/** Mínimo de cozinheiros pagos pra abrir o sorteio e de pratos pra degustação. */
export const MIN_COOKS = 3;
export const MIN_DISHES = 3;

export function nextPhase(p: Phase): Phase | null {
  return PHASES[PHASES.indexOf(p) + 1] ?? null;
}

export function isAtOrAfter(p: Phase, ref: Phase): boolean {
  return PHASES.indexOf(p) >= PHASES.indexOf(ref);
}

/** Estado lido do banco pelo servidor antes de avançar a fase. */
export interface PhaseSnapshot {
  phase: Phase;
  nowMs: number;
  paidCooks: number;
  unpaidCooks: number;
  dessertPool: number;
  ingredientPool: number;
  cooksWithoutDraw: number;
  confirmedDishes: number;
  unconfirmedDishes: number;
  qualifVoters: { expected: number; completed: number };
  finalVoters: { expected: number; voted: number };
  betWindowClosesAtMs: number | null;
  /** Presentes do leilão: total cadastrado e quantos ainda estão na fila. */
  auctionItems: { total: number; queued: number };
  /** A numeração da degustação já foi sorteada (ação própria, no check-in). */
  dishesNumbered: boolean;
}

/** blocking impede avançar; warnings pedem confirmação no painel do admin. */
export interface TransitionCheck {
  blocking: string[];
  warnings: string[];
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function checkDrawOpen(s: PhaseSnapshot, out: TransitionCheck): void {
  if (s.paidCooks < MIN_COOKS) {
    out.blocking.push(`Só ${plural(s.paidCooks, "cozinheiro pagou", "cozinheiros pagaram")} (mínimo ${MIN_COOKS})`);
  }
  const minD = minDessertPool(s.paidCooks);
  if (s.dessertPool < minD) out.blocking.push(`Pool de sobremesas tem ${s.dessertPool}; mínimo ${minD}`);
  const minI = minIngredientPool(s.paidCooks);
  if (s.ingredientPool < minI) out.blocking.push(`Pool de ingredientes tem ${s.ingredientPool}; mínimo ${minI}`);
  if (s.unpaidCooks > 0) {
    out.warnings.push(
      plural(
        s.unpaidCooks,
        'cozinheiro não pagou e vai virar "só come e vota"',
        'cozinheiros não pagaram e vão virar "só come e vota"',
      ),
    );
  }
}

/**
 * Começar a degustação: só depois de sortear a numeração. O check-in fecha no
 * sorteio (ausentes saem ali), então a contagem de pratos é conferida lá.
 */
function checkTasting(s: PhaseSnapshot, out: TransitionCheck): void {
  if (!s.dishesNumbered) out.blocking.push("Sorteie a numeração antes de começar a degustação");
}

/** Pratos confirmados e ausentes, conferidos no momento de sortear a numeração. */
function checkDishCount(s: PhaseSnapshot, out: TransitionCheck): void {
  if (s.confirmedDishes < MIN_DISHES) {
    out.blocking.push(`Só ${plural(s.confirmedDishes, "prato confirmado", "pratos confirmados")} (mínimo ${MIN_DISHES})`);
  }
  if (s.unconfirmedDishes > 0) {
    out.warnings.push(
      plural(s.unconfirmedDishes, "prato sem check-in vai sair da batalha", "pratos sem check-in vão sair da batalha"),
    );
  }
}

function checkWindowClosed(s: PhaseSnapshot, out: TransitionCheck): void {
  if (s.betWindowClosesAtMs === null) out.blocking.push("A janela de apostas não foi aberta");
  else if (s.nowMs < s.betWindowClosesAtMs) out.blocking.push("A janela de apostas ainda está aberta");
}

function checkPendingVoters(pending: number, one: string, many: string, out: TransitionCheck): void {
  if (pending > 0) out.warnings.push(plural(pending, one, many));
}

/** Pendências de avançar de `s.phase` para `to`. A máquina só anda pra frente, uma fase por vez. */
export function checkTransition(s: PhaseSnapshot, to: Phase): TransitionCheck {
  const out: TransitionCheck = { blocking: [], warnings: [] };
  if (nextPhase(s.phase) !== to) {
    out.blocking.push(`Transição inválida: ${s.phase} → ${to}`);
    return out;
  }
  switch (to) {
    case "draw_open":
      checkDrawOpen(s, out);
      break;
    case "draw_closed":
      if (s.cooksWithoutDraw > 0) {
        out.blocking.push(plural(s.cooksWithoutDraw, "cozinheiro ainda não sorteou", "cozinheiros ainda não sortearam"));
      }
      break;
    case "tasting":
      checkTasting(s, out);
      break;
    case "qualif_betting": {
      const pending = s.qualifVoters.expected - s.qualifVoters.completed;
      checkPendingVoters(pending, "pessoa ainda não respondeu", "pessoas ainda não responderam", out);
      break;
    }
    case "final_betting": {
      const pending = s.finalVoters.expected - s.finalVoters.voted;
      checkPendingVoters(pending, "pessoa ainda não votou", "pessoas ainda não votaram", out);
      break;
    }
    case "qualif_revealed":
    case "grand_reveal":
      checkWindowClosed(s, out);
      break;
    case "auction":
      if (s.auctionItems.total === 0) out.blocking.push("Cadastre pelo menos 1 presente do leilão.");
      break;
    case "closed":
      if (s.auctionItems.queued > 0) {
        out.warnings.push(
          `${plural(s.auctionItems.queued, "presente", "presentes")} ainda na fila. Encerrar mesmo assim?`,
        );
      }
      break;
    default:
      break;
  }
  return out;
}

/**
 * Sortear a numeração (dentro do check-in): fecha o check-in, numera os pratos
 * confirmados e gera as opções do palpite, sem abrir a degustação. Uma vez só.
 */
export function checkNumbering(s: PhaseSnapshot): TransitionCheck {
  const out: TransitionCheck = { blocking: [], warnings: [] };
  if (s.phase !== "checkin") {
    out.blocking.push("A numeração só sai durante o check-in");
    return out;
  }
  if (s.dishesNumbered) {
    out.blocking.push("A numeração já foi sorteada");
    return out;
  }
  checkDishCount(s, out);
  return out;
}

