import type { GameConfig } from "./config";
import type { Role, Stage } from "./types";

export type BetError =
  | "admin_cannot_bet"
  | "finalist_cannot_bet_final"
  | "invalid_stake"
  | "stake_out_of_range"
  | "insufficient_balance"
  | "already_bet"
  | "window_closed"
  | "window_not_open";

export interface BetCheckInput {
  role: Role;
  /** O apostador é cozinheiro de um dos 2 finalistas. */
  isFinalist: boolean;
  stage: Stage;
  stake: number;
  balance: number;
  /** Já existe bilhete dele neste mercado. */
  alreadyBet: boolean;
  nowMs: number;
  opensAtMs: number;
  closesAtMs: number;
  config: GameConfig;
}

/** Valida um bilhete antes de gravar. Devolve o primeiro erro ou null. */
export function validateBet(input: BetCheckInput): BetError | null {
  const { role, isFinalist, stage, stake, balance, config } = input;
  if (role === "admin") return "admin_cannot_bet";
  if (stage === "final" && isFinalist) return "finalist_cannot_bet_final";
  if (input.nowMs < input.opensAtMs) return "window_not_open";
  if (input.nowMs >= input.closesAtMs) return "window_closed";
  if (input.alreadyBet) return "already_bet";
  if (!Number.isInteger(stake)) return "invalid_stake";
  if (stake < config.bets.minStake || stake > config.bets.maxStake) return "stake_out_of_range";
  if (stake > balance) return "insufficient_balance";
  return null;
}

/**
 * A odd recalculada no servidor caiu em relação à que o bilhete mostrava:
 * não grava e pede nova confirmação.
 */
export function needsReconfirm(quotedBp: number, expectedBp: number): boolean {
  return quotedBp < expectedBp;
}
