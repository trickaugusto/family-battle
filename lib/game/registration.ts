/**
 * Regras puras do cadastro aberto (D7): normalização de nome e tradução da
 * escolha de papel. Sem I/O. O servidor (`lib/server/participants`) cuida da
 * transação, da unicidade do nome e dos bônus tardios.
 */

import type { Role } from "./types";

const MAX_NAME = 40;

/** Trim + colapsa espaços internos. Vazio ou maior que 40 chars → null. */
export function normalizeName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length === 0 || name.length > MAX_NAME) return null;
  return name;
}

export type RoleChoice = "cook" | "guest";

/** "vou cozinhar" → cook/active; "só como e voto" → guest/sem status. */
export function roleFromChoice(choice: RoleChoice): {
  role: Role;
  cookStatus: "active" | null;
} {
  return choice === "cook"
    ? { role: "cook", cookStatus: "active" }
    : { role: "guest", cookStatus: null };
}
