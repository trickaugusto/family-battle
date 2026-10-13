import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "./db";

/**
 * Garante que uma ação identificada por `key` produza efeito uma única vez.
 * Na primeira execução roda `fn`, grava o resultado em action_keys e o
 * devolve. Em repetições, devolve o resultado salvo sem efeito novo.
 */
export async function withIdempotency<T>(
  tx: Tx,
  key: string,
  participantId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const existing = await tx.execute<{ result: T }>(sql`
    select result from action_keys where idempotency_key = ${key}
  `);
  const prior = existing[0]?.result;
  if (prior !== undefined && prior !== null) {
    return prior;
  }

  const result = await fn();

  await tx.execute(sql`
    insert into action_keys (idempotency_key, participant_id, result)
    values (${key}, ${participantId}, ${JSON.stringify(result)}::jsonb)
    on conflict (idempotency_key) do nothing
  `);

  return result;
}
