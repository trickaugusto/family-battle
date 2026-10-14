/** Status do pool pro cabeçalho do cadastro (verde ≥ mínimo, vermelho abaixo). */
export function poolStatus(count: number, min: number): { ok: boolean; label: string } {
  return { ok: count >= min, label: `mínimo ${min}` };
}
