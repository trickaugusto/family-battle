/**
 * Rodízio do patrocínio (D17): tudo é função pura, sem estado no banco. O ouro
 * é dirigido pelo relógio (TV e celular iguais no mesmo instante); o master é
 * sorteado a cada exibição (revisto em 24/12).
 */

/** O carrossel ouro troca de patrocinador a cada 6 segundos. */
export const GOLD_PERIOD_MS = 6_000;

/**
 * Master sorteado pra uma exibição do cartão. Com mais de um master pago, cada
 * aparição (celular ao entrar/trocar de fase, TV na troca, chamada da grande
 * revelação) sorteia um, pra todos dividirem a exposição mesmo quando o evento
 * fica parado numa fase. O sorteio (`random`, em [0, 1)) vem de quem chama:
 * `lib/game` não usa aleatoriedade própria. Lista vazia ⇒ null.
 */
export function pickMaster<T>(masters: readonly T[], random: () => number): T | null {
  if (masters.length === 0) return null;
  const index = Math.min(Math.floor(random() * masters.length), masters.length - 1);
  return masters[Math.max(index, 0)] ?? null;
}

/**
 * Patrocinador ouro no instante `elapsedMs`, dirigido pelo relógio (nunca por
 * um índice próprio): troca a cada `periodMs`. Lista vazia ⇒ null.
 */
export function goldAt<T>(
  golds: readonly T[],
  elapsedMs: number,
  periodMs: number = GOLD_PERIOD_MS,
): T | null {
  if (golds.length === 0) return null;
  const safe = elapsedMs < 0 ? 0 : elapsedMs;
  const index = Math.floor(safe / periodMs) % golds.length;
  return golds[index] ?? null;
}

/**
 * Ordem estável da faixa prata, por nome, pra ela não pular quando a leitura
 * recarrega. Não muta a entrada.
 */
export function silverOrder<T extends { name: string }>(silvers: readonly T[]): T[] {
  return [...silvers].sort((a, b) => a.name.localeCompare(b.name));
}
