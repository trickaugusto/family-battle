import type { Phase, Role } from "../game/types";

export interface RoleToggle {
  show: boolean;
  target: "cook" | "guest";
  label: string;
  blockedNote: string | null;
}

const PAID_NOTE = "Inscrição paga. Pra trocar de papel, fale com o organizador.";

/**
 * Decide o botão de troca de papel na home. Só em `setup` e só pra não-admin;
 * cozinheiro já pago não troca sozinho (nota explica), decisão de 14/10.
 */
export function roleToggle(input: { phase: Phase; role: Role; paid: boolean }): RoleToggle {
  const target = input.role === "cook" ? "guest" : "cook";
  const label = target === "cook" ? "Vou cozinhar" : "Só como e voto";

  if (input.role === "admin" || input.phase !== "setup") {
    return { show: false, target, label, blockedNote: null };
  }
  if (input.role === "cook" && input.paid) {
    return { show: false, target, label, blockedNote: PAID_NOTE };
  }
  return { show: true, target, label, blockedNote: null };
}
