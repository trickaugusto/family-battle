/**
 * Monta a `queryKey` das leituras do dia incluindo a identidade do participante
 * atual no fim. O prefixo `[base, code]` continua estável — é por ele que o
 * canal Realtime invalida (match por prefixo) —, enquanto a identidade no fim
 * dá a cada pessoa seu próprio balde de cache no mesmo aparelho. Sem I/O.
 */
export function personKey(
  base: string,
  code: string,
  identity: string,
): readonly [string, string, string] {
  return [base, code, identity] as const;
}
