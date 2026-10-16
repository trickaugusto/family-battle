"use server";

import { revalidatePath } from "next/cache";

import { emitTopic } from "../../realtime/emit";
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

/**
 * Cadastro aberto: cria member + participant + carteira e vincula o aparelho.
 * NÃO redireciona — a pessoa recém-criada ainda não tem PIN; o cliente segue
 * pro passo de criação de PIN (enterAction) com o participantId devolvido.
 */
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
  // Gente nova aparece no "Quem levou?" do leiloeiro sem recarregar.
  if (result.ok) await emitTopic(parsed.code, "people");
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
