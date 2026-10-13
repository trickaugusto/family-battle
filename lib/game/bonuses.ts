import type { GameConfig } from "./config";
import { isAtOrAfter } from "./phases";
import type { Credit, LedgerReason, Phase, Role } from "./types";

export interface TransitionContext {
  participants: readonly { id: string; role: Role }[];
  /** Cozinheiros cujo prato foi confirmado no check-in. */
  confirmedCookIds: readonly string[];
}

const credit = (participantId: string, amount: number, reason: LedgerReason): Credit => ({
  participantId,
  amount,
  reason,
});

/**
 * Bônus coletivos ao entrar numa fase: checkin (+100 pra todos, +50 pro
 * admin), tasting (+50 por prato confirmado) e auction (+100 pra todos).
 */
export function transitionCredits(to: Phase, ctx: TransitionContext, config: GameConfig): Credit[] {
  const { coins } = config;
  switch (to) {
    case "checkin":
      return [
        ...ctx.participants.map((p) => credit(p.id, coins.start, "start")),
        ...ctx.participants.filter((p) => p.role === "admin").map((p) => credit(p.id, coins.organize, "organize")),
      ];
    case "tasting":
      return ctx.confirmedCookIds.map((id) => credit(id, coins.cook, "cook"));
    case "auction":
      return ctx.participants.map((p) => credit(p.id, coins.auctionBonus, "auction_bonus"));
    default:
      return [];
  }
}

/** Pódio da batalha: +500 / +300 / +150. */
export function podiumCredits(
  podium: { first: string; second: string; third: string },
  config: GameConfig,
): Credit[] {
  const [first, second, third] = config.coins.podium;
  return [
    credit(podium.first, first, "podium"),
    credit(podium.second, second, "podium"),
    credit(podium.third, third, "podium"),
  ];
}

/** Quem entra no meio do evento recebe os bônus coletivos já pagos (início e leilão). */
export function lateJoinCredits(participantId: string, phase: Phase, config: GameConfig): Credit[] {
  const credits: Credit[] = [];
  if (isAtOrAfter(phase, "checkin")) credits.push(credit(participantId, config.coins.start, "start"));
  if (isAtOrAfter(phase, "auction")) {
    credits.push(credit(participantId, config.coins.auctionBonus, "auction_bonus"));
  }
  return credits;
}
