import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../db";

export type InsertMemberResult =
  | { ok: true; id: string }
  | { ok: false; reason: "name_taken" };

const UNIQUE_VIOLATION = "23505";

/** O erro do postgres pode vir embrulhado pelo Drizzle; o 23505 fica na causa. */
function isUniqueViolation(err: unknown): boolean {
  const has = (e: unknown): boolean =>
    typeof e === "object" && e !== null && "code" in e && e.code === UNIQUE_VIOLATION;
  if (has(err)) return true;
  return typeof err === "object" && err !== null && "cause" in err
    ? has((err as { cause: unknown }).cause)
    : false;
}

/**
 * Insere um membro respeitando `unique (family_id, name)`, dentro de um
 * SAVEPOINT: numa corrida, o 23505 é capturado e vira `name_taken` sem abortar
 * a transação externa (um `rollback to savepoint` a mantém utilizável). Fecha
 * o Review Focus #1 também sob concorrência, não só no caminho sequencial.
 */
export async function insertMemberUnique(
  tx: Tx,
  familyId: string,
  name: string,
): Promise<InsertMemberResult> {
  try {
    // Transação aninhada do Drizzle = SAVEPOINT: ao lançar, faz rollback ao
    // savepoint e a transação externa segue utilizável.
    const id = await tx.transaction(async (sp) => {
      const rows = await sp.execute<{ id: string }>(sql`
        insert into members (family_id, name) values (${familyId}, ${name}) returning id
      `);
      return rows[0]!.id;
    });
    return { ok: true, id };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, reason: "name_taken" };
    throw err;
  }
}

export type RenameMemberResult = { ok: true } | { ok: false; reason: "name_taken" };

/** Renomeia um membro respeitando a unicidade, no mesmo esquema de savepoint. */
export async function renameMemberUnique(
  tx: Tx,
  memberId: string,
  name: string,
): Promise<RenameMemberResult> {
  try {
    await tx.transaction(async (sp) => {
      await sp.execute(sql`update members set name = ${name} where id = ${memberId}`);
    });
    return { ok: true };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, reason: "name_taken" };
    throw err;
  }
}
