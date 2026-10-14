import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "./db";

/**
 * Garante que uma ação identificada por `key` produza efeito uma única vez.
 *
 * Reserva a chave com um INSERT ... ON CONFLICT DO NOTHING antes de rodar
 * `fn`. Só a transação que conseguir inserir a linha executa o efeito e grava
 * o resultado; chamadas concorrentes com a mesma chave bloqueiam na linha
 * reservada e, ao liberar, devolvem o resultado salvo sem efeito novo.
 */
export async function withIdempotency<T>(
  tx: Tx,
  key: string,
  participantId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  const reserved = await tx.execute<{ idempotency_key: string }>(sql`
    insert into action_keys (idempotency_key, participant_id)
    values (${key}, ${participantId})
    on conflict (idempotency_key) do nothing
    returning idempotency_key
  `);

  if (reserved.length === 0) {
    // Chave já existia (ou foi reservada por outra transação, agora commitada).
    // Trava a linha para esperar o resultado e o devolve.
    const existing = await tx.execute<{ result: T | null }>(sql`
      select result from action_keys where idempotency_key = ${key} for update
    `);
    const prior = existing[0]?.result;
    if (prior === undefined || prior === null) {
      throw new Error(`ação idempotente ${key} sem resultado gravado`);
    }
    return prior;
  }

  const result = await fn();

  await tx.execute(sql`
    update action_keys set result = ${JSON.stringify(result)}::jsonb
    where idempotency_key = ${key}
  `);

  return result;
}
