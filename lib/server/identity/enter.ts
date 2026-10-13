import "server-only";

import { sql } from "drizzle-orm";

import type { Role } from "../../game/types";
import { isLocked, isValidPin, registerPinFailure } from "../../game/identity";
import { withTx } from "../db";
import type { Tx } from "../db";
import { bindDevice } from "./device";
import { hashPin, verifyPin } from "./pin-hash";

export interface EnterInput {
  authUid: string;
  eventCode: string;
  participantId: string;
  pin: string;
  confirmPin?: string;
  nowMs: number;
}

export type EnterResult =
  | { ok: true; participantId: string; created: boolean }
  | { ok: false; reason: "not_found" | "invalid_pin" | "mismatch" | "wrong_pin" | "admin_needs_script" }
  | { ok: false; reason: "locked"; lockedUntil: string };

interface LockedRow {
  event_id: string;
  role: Role;
  pin_hash: string | null;
  pin_fails: number;
  pin_locked_until: string | null;
}

/** Trava a linha do participante casada com o código do evento. */
async function lockRow(tx: Tx, participantId: string, eventCode: string): Promise<LockedRow | null> {
  const rows = await tx.execute<LockedRow>(sql`
    select p.event_id, p.role, p.pin_hash, p.pin_fails, p.pin_locked_until
    from participants p
    join events e on e.id = p.event_id
    where p.id = ${participantId} and e.code = ${eventCode}
    for update of p
  `);
  return rows[0] ?? null;
}

/**
 * Cria ou confere o PIN e vincula o aparelho. Tudo numa transação, com a
 * linha travada. Erro de PIN é persistido e devolvido (não lançado), pra que
 * o contador de tentativas seja commitado.
 */
export function enterWithPin(input: EnterInput): Promise<EnterResult> {
  return withTx(async (tx) => {
    const row = await lockRow(tx, input.participantId, input.eventCode);
    if (!row) return { ok: false, reason: "not_found" };

    const lockedUntilMs = row.pin_locked_until ? Date.parse(row.pin_locked_until) : null;
    if (isLocked(lockedUntilMs, input.nowMs)) {
      return { ok: false, reason: "locked", lockedUntil: row.pin_locked_until! };
    }

    if (row.pin_hash === null) {
      return createPin(tx, input, row.role, row.event_id);
    }
    return checkPin(tx, input, row);
  });
}

async function createPin(
  tx: Tx,
  input: EnterInput,
  role: Role,
  eventId: string,
): Promise<EnterResult> {
  if (role === "admin") return { ok: false, reason: "admin_needs_script" };
  if (!isValidPin(input.pin, role)) return { ok: false, reason: "invalid_pin" };
  if (input.confirmPin !== input.pin) return { ok: false, reason: "mismatch" };

  const hash = await hashPin(input.pin);
  await tx.execute(sql`
    update participants
    set pin_hash = ${hash}, pin_fails = 0, pin_locked_until = null
    where id = ${input.participantId}
  `);
  await bindDevice(tx, input.authUid, eventId, input.participantId);
  return { ok: true, participantId: input.participantId, created: true };
}

async function checkPin(tx: Tx, input: EnterInput, row: LockedRow): Promise<EnterResult> {
  const ok = await verifyPin(input.pin, row.pin_hash!);
  if (!ok) {
    const next = registerPinFailure(row.pin_fails, input.nowMs);
    const lockedUntilIso = next.lockedUntilMs ? new Date(next.lockedUntilMs).toISOString() : null;
    await tx.execute(sql`
      update participants
      set pin_fails = ${next.fails}, pin_locked_until = ${lockedUntilIso}
      where id = ${input.participantId}
    `);
    if (lockedUntilIso) return { ok: false, reason: "locked", lockedUntil: lockedUntilIso };
    return { ok: false, reason: "wrong_pin" };
  }

  await tx.execute(sql`
    update participants
    set pin_fails = 0, pin_locked_until = null
    where id = ${input.participantId}
  `);
  await bindDevice(tx, input.authUid, row.event_id, input.participantId);
  return { ok: true, participantId: input.participantId, created: false };
}
