import "server-only";

import { sql } from "drizzle-orm";

import { canChangeRole, type RoleChangeError, type RoleChangeTarget } from "../../game/role-change";
import { roleFromChoice } from "../../game/registration";
import type { Phase, Role } from "../../game/types";
import { withTx } from "../db";

export type ChangeRoleResult =
  | { ok: true }
  | { ok: false; reason: RoleChangeError | "forbidden" | "not_found" };

type BoundRow = { participant_id: string; role: Role; paid: boolean; phase: Phase };

/**
 * A própria pessoa troca cozinhar ↔ só come e vota, pelo aparelho vinculado.
 * Trava a linha, aplica a regra pura `canChangeRole` sobre a fase do evento,
 * e grava `role` + `cook_status`. Nunca mexe em `paid`.
 */
export function changeOwnRole(input: {
  authUid: string;
  target: RoleChangeTarget;
  nowMs: number;
}): Promise<ChangeRoleResult> {
  return withTx(async (tx): Promise<ChangeRoleResult> => {
    const rows = await tx.execute<BoundRow>(sql`
      select p.id as participant_id, p.role, p.paid, e.phase
      from devices d
      join participants p on p.id = d.participant_id
      join events e on e.id = p.event_id
      where d.auth_uid = ${input.authUid}
      for update of p
    `);
    const row = rows[0];
    if (!row) return { ok: false, reason: "not_found" };

    const err = canChangeRole({
      phase: row.phase,
      current: row.role,
      target: input.target,
      paid: row.paid,
    });
    if (err) return { ok: false, reason: err };

    const { role, cookStatus } = roleFromChoice(input.target);
    await tx.execute(sql`
      update participants set role = ${role}, cook_status = ${cookStatus}
      where id = ${row.participant_id}
    `);
    return { ok: true };
  });
}
