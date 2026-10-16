import "server-only";

interface SupabaseResult<T> {
  data: T | null;
  error: { message: string } | null;
}

/**
 * Desembrulha um retorno do Supabase (`{ data, error }`) propagando o erro em
 * vez de tratá-lo como lista vazia: assim uma falha de permissão/rede/RLS vira
 * uma exceção (que o route handler transforma em 500), não um "sem dados"
 * silencioso. `data` nulo sem erro continua sendo um vazio válido.
 */
export function unwrap<T>(result: SupabaseResult<T>, label: string): T | null {
  if (result.error) {
    throw new Error(`leitura de ${label} falhou: ${result.error.message}`);
  }
  return result.data;
}
