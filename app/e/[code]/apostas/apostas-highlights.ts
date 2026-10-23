/**
 * Opções que passaram a ser turbinadas entre a leitura anterior e a atual
 * (puro, sem I/O). Serve pra disparar o aviso curto "Odd turbinada na opção #N!"
 * só quando entra uma turbinada nova, não a cada polling. Sem leitura anterior
 * (`null`, primeira carga), nada é novo. A ordem segue a da leitura atual.
 */
export function newlyBoosted(prev: readonly string[] | null, now: readonly string[]): string[] {
  if (prev === null) return [];
  const before = new Set(prev);
  return now.filter((id) => !before.has(id));
}
