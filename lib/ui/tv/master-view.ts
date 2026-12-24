import { pickMaster } from "../../game/sponsorship";
import type { Phase } from "../../game/types";
import { shouldShowMaster } from "../master-moment";

/**
 * Master da TV na troca de fase: mesmo sorteio do celular (`pickMaster`) e mesmas
 * exceções do celular (`shouldShowMaster`: nada nas aberturas de aposta, nada
 * sem master pago, nada se a fase não mudou). Null = não mostrar.
 */
export function tvMasterFor<T>(input: {
  phase: Phase;
  lastSeenPhase: Phase | null;
  masters: readonly T[];
  /** Sorteio em [0, 1); padrão `Math.random`. */
  random?: () => number;
}): T | null {
  const show = shouldShowMaster({
    phase: input.phase,
    lastSeenPhase: input.lastSeenPhase,
    hasMaster: input.masters.length > 0,
  });
  if (!show) return null;
  return pickMaster(input.masters, input.random ?? Math.random);
}
