/**
 * Regra pura da troca de papel pela própria pessoa (decisão 14/10): só em
 * `setup` e só pra quem não pagou. Papel e pagamento são colunas separadas;
 * "cozinhar exige pagar" não trava a troca aqui — o que decide o pote é o
 * efeito de `draw_open` (D6). Sem I/O.
 */

import type { Phase, Role } from "./types";

export type RoleChangeTarget = "cook" | "guest";
export type RoleChangeError = "not_setup" | "already_paid" | "same_role" | "admin";

export function canChangeRole(input: {
  phase: Phase;
  current: Role;
  target: RoleChangeTarget;
  paid: boolean;
}): RoleChangeError | null {
  if (input.current === "admin") return "admin";
  if (input.phase !== "setup") return "not_setup";
  if (input.paid) return "already_paid";
  if (input.current === input.target) return "same_role";
  return null;
}
