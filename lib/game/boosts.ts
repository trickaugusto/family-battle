import { BOOST_DURATION_MS } from "./config";
import { pick, type Rng } from "./rng";
import { compareIds } from "./stats";

export interface PlannedBoost {
  marketId: string;
  optionId: string;
  startsAtMs: number;
  endsAtMs: number;
}

export interface BoostTarget {
  marketId: string;
  optionId: string;
}

const STEP_MS = 90_000;
const JITTER_MS = 15_000;

/** Passo até a próxima turbinada: 90 s ± 15 s. */
function nextStep(rng: Rng): number {
  return STEP_MS + rng.int(2 * JITTER_MS + 1) - JITTER_MS;
}

/** Sorteia um mercado distinto e depois uma opção dele (ambos em ordem de id). */
function pickTarget(targets: readonly BoostTarget[], rng: Rng): BoostTarget {
  const markets = [...new Set(targets.map((t) => t.marketId))].sort(compareIds);
  const marketId = pick(markets, rng);
  const options = targets
    .filter((t) => t.marketId === marketId)
    .map((t) => t.optionId)
    .sort(compareIds);
  return { marketId, optionId: pick(options, rng) };
}

/**
 * Turbinadas pré-sorteadas ao abrir a janela: uma a cada ~90 s, 30 s cada,
 * sempre terminando dentro da janela (nunca começam nos últimos 30 s).
 */
export function planBoosts(
  input: { opensAtMs: number; closesAtMs: number; targets: readonly BoostTarget[] },
  rng: Rng,
): PlannedBoost[] {
  if (input.targets.length === 0) return [];
  const boosts: PlannedBoost[] = [];
  let t = input.opensAtMs + nextStep(rng);
  while (t + BOOST_DURATION_MS <= input.closesAtMs) {
    boosts.push({ ...pickTarget(input.targets, rng), startsAtMs: t, endsAtMs: t + BOOST_DURATION_MS });
    t += nextStep(rng);
  }
  return boosts;
}

/** Ativa em [startsAtMs, endsAtMs). */
export function isBoostActive(boost: PlannedBoost, nowMs: number): boolean {
  return boost.startsAtMs <= nowMs && nowMs < boost.endsAtMs;
}

export function activeBoostOn(boosts: readonly PlannedBoost[], optionId: string, nowMs: number): boolean {
  return boosts.some((b) => b.optionId === optionId && isBoostActive(b, nowMs));
}
