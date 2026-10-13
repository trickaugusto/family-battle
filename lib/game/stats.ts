/** Helpers numéricos compartilhados pelas regras de nota. */

/** Arredonda pra 4 casas como inteiro, pra comparar notas sem ruído de ponto flutuante. */
export function q4(x: number): number {
  return Math.round(x * 10_000);
}

/** Ordem de ids independente de locale (determinística em qualquer runtime). */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) throw new Error("mean: lista vazia");
  return values.reduce((s, v) => s + v, 0) / values.length;
}

/** Desvio-padrão populacional. */
export function populationStdDev(values: readonly number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}
