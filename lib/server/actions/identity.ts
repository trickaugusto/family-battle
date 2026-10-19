"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { afterEnterPath } from "../../ui/entry-routes";
import { createSessionClient } from "../supabase/session-client";
import { ensureAuthUid, getAuthUid } from "../session";
import { enterWithPin, type EnterResult } from "../identity/enter";
import { resetPin, type ResetResult } from "../identity/reset";
import { switchPerson } from "../identity/switch";
import { codeSchema, enterSchema, resetSchema } from "../identity/schemas";
import { emitTopic } from "../../realtime/emit";
import { noticeAfterEnter } from "../../realtime/topics";

export type FindEventState = { error?: string };

/**
 * Valida o código digitado em `/` e, se o evento existir, leva pra `/e/CODE`.
 * Usada com useActionState no formulário de código.
 */
export async function findEventAction(
  _prev: FindEventState,
  formData: FormData,
): Promise<FindEventState> {
  const parsed = codeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) {
    return { error: "Não achamos esse evento. Confere as 4 letras na TV." };
  }
  const client = await createSessionClient();
  const { data } = await client.rpc("event_public", { p_code: parsed.data.code });
  if (!Array.isArray(data) || data.length === 0) {
    return { error: "Não achamos esse evento. Confere as 4 letras na TV." };
  }
  redirect(`/e/${parsed.data.code}`);
}

/**
 * Cria/confere o PIN, garantindo a sessão anônima no servidor antes. No
 * sucesso, redireciona: PIN recém-criado vai pras boas-vindas, quem só entrou
 * de novo vai direto pro início. A action grava cookie, então o Next já
 * re-renderiza a página na resposta; o redirect faz essa troca ser a certa.
 * Só devolve resultado em caso de erro.
 */
export async function enterAction(input: unknown): Promise<EnterResult> {
  const parsed = enterSchema.parse(input);
  const authUid = await ensureAuthUid();
  const result = await enterWithPin({
    authUid,
    eventCode: parsed.code,
    participantId: parsed.participantId,
    pin: parsed.pin,
    confirmPin: parsed.confirmPin,
    nowMs: Date.now(),
  });
  // Avisa antes do redirect (que interrompe a action): PIN novo entra na
  // lista "JÁ ENTRARAM" da TV.
  const notice = noticeAfterEnter(result);
  if (notice) await emitTopic(parsed.code, notice);
  if (result.ok) redirect(afterEnterPath(parsed.code, result.created));
  return result;
}

/** Trocar de pessoa: desfaz o vínculo deste aparelho e volta pra lista. */
export async function switchPersonAction(code: string): Promise<void> {
  const parsed = codeSchema.parse({ code });
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (authUid) await switchPerson(authUid);
  revalidatePath(`/e/${parsed.code}`);
  redirect(`/e/${parsed.code}`);
}

/** Admin reseta o PIN de um participante. */
export async function resetPinAction(input: unknown): Promise<ResetResult> {
  const parsed = resetSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  return resetPin(authUid, parsed.participantId);
}
