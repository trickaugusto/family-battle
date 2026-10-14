"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { afterEnterPath } from "../../ui/entry-routes";
import { ensureAuthUid, getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { createParticipant, type CreateResult } from "../participants/create";
import { changeOwnRole, type ChangeRoleResult } from "../participants/role";
import { setPaid, type SetPaidResult } from "../participants/pay";
import {
  removeParticipant,
  renameParticipant,
  type RemoveResult,
  type RenameResult,
} from "../participants/manage";
import {
  changeRoleSchema,
  registerSchema,
  removeSchema,
  renameSchema,
  setPaidSchema,
} from "../preevent/schemas";

/** Cadastro aberto: cria a pessoa e, no sucesso, segue pro PIN (boas-vindas). */
export async function registerAction(input: unknown): Promise<CreateResult> {
  const parsed = registerSchema.parse(input);
  const authUid = await ensureAuthUid();
  const result = await createParticipant({
    authUid,
    eventCode: parsed.code,
    name: parsed.name,
    choice: parsed.choice,
    idempotencyKey: parsed.idempotencyKey,
    nowMs: Date.now(),
  });
  if (result.ok) redirect(afterEnterPath(parsed.code, true));
  return result;
}

/** A pessoa troca o próprio papel (cozinhar ↔ só come e vota). */
export async function changeRoleAction(code: string, input: unknown): Promise<ChangeRoleResult> {
  const parsed = changeRoleSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await changeOwnRole({ authUid, target: parsed.target, nowMs: Date.now() });
  if (result.ok) revalidatePath(`/e/${code}`);
  return result;
}

/** Organizador marca/desmarca pago. */
export async function setPaidAction(code: string, input: unknown): Promise<SetPaidResult> {
  const parsed = setPaidSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await setPaid({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin/participantes`);
  return result;
}

/** Organizador renomeia. */
export async function renameAction(code: string, input: unknown): Promise<RenameResult> {
  const parsed = renameSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await renameParticipant({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin/participantes`);
  return result;
}

/** Organizador remove. */
export async function removeAction(code: string, input: unknown): Promise<RemoveResult> {
  const parsed = removeSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await removeParticipant({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin/participantes`);
  return result;
}
