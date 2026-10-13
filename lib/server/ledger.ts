import "server-only";

import { sql } from "drizzle-orm";

import type { ledgerReason } from "../db/schema/enums";
import type { Tx } from "./db";

export type LedgerReason = (typeof ledgerReason.enumValues)[number];

export interface ApplyCoinsArgs {
  participantId: string;
  amount: number;
  reason: LedgerReason;
  refType?: string;
  refId?: string;
}

export interface ApplyCoinsResult {
  balance: number;
}

/**
 * Aplica um movimento de moedas dentro de uma transação: trava a carteira,
 * valida o saldo e grava a linha no ledger. Rejeita se o saldo ficaria < 0.
 */
export async function applyCoins(tx: Tx, args: ApplyCoinsArgs): Promise<ApplyCoinsResult> {
  const { participantId, amount, reason, refType, refId } = args;

  const locked = await tx.execute<{ balance: number }>(sql`
    select balance from wallets
    where participant_id = ${participantId}
    for update
  `);
  const current = locked[0]?.balance;
  if (current === undefined) {
    throw new Error(`carteira não encontrada para participante ${participantId}`);
  }

  const next = current + amount;
  if (next < 0) {
    throw new Error(`saldo insuficiente: ${current} + ${amount} < 0`);
  }

  await tx.execute(sql`
    update wallets set balance = ${next}
    where participant_id = ${participantId}
  `);

  await tx.execute(sql`
    insert into coin_ledger (participant_id, amount, reason, ref_type, ref_id)
    values (${participantId}, ${amount}, ${reason}, ${refType ?? null}, ${refId ?? null})
  `);

  return { balance: next };
}
