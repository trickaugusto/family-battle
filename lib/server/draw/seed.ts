import "server-only";

import { randomInt } from "node:crypto";

/**
 * Semente do sorteio: inteiro em [0, 2^32), gerada no servidor com CSPRNG.
 * É o único ponto do servidor que gera semente de sorteio; `lib/game` recebe
 * a semente por fora (createRng) e fica puro.
 */
export function newSeed(): number {
  return randomInt(0, 2 ** 32);
}
