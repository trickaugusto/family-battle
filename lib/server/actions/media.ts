"use server";

import { revalidatePath } from "next/cache";

import { z } from "zod";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { attachMedia, resolveUploadPath, type MediaResult } from "../media/attach";
import { createUploadUrl } from "../media/sign";
import { MEDIA_KINDS } from "../media/paths";
import { emitTopic } from "../../realtime/emit";
import type { RealtimeTopic } from "../../realtime/topics";

const targetSchema = z.object({ kind: z.enum(MEDIA_KINDS), id: z.uuid() });

export type UploadTicketResult =
  | { ok: true; path: string; token: string }
  | { ok: false; reason: "forbidden" | "not_found" };

async function uid(): Promise<string | null> {
  return getAuthUid(await createSessionClient());
}

/**
 * Pede o bilhete de upload. O **servidor** decide o caminho (o cliente nunca
 * escolhe onde grava) e só assina se o alvo for de quem pediu: logo é do
 * organizador, foto do presente é do dono, foto da sobremesa é do cozinheiro.
 */
export async function requestUploadAction(input: unknown): Promise<UploadTicketResult> {
  const target = targetSchema.parse(input);
  const authUid = await uid();
  if (!authUid) return { ok: false, reason: "forbidden" };

  const resolved = await resolveUploadPath(authUid, target);
  if (!resolved.ok) return resolved;
  const ticket = await createUploadUrl(resolved.path);
  return { ok: true, path: ticket.path, token: ticket.token };
}

/** Qual aviso cada tipo de foto dispara. */
const TOPIC: Record<(typeof MEDIA_KINDS)[number], RealtimeTopic> = {
  "sponsor-logo": "sponsors",
  gift: "auction",
  dish: "votes",
};

/** Grava o caminho da foto na linha do alvo, depois do upload. */
export async function attachMediaAction(code: string, input: unknown): Promise<MediaResult> {
  const target = targetSchema.parse(input);
  const authUid = await uid();
  if (!authUid) return { ok: false, reason: "forbidden" };

  const result = await attachMedia(authUid, target);
  if (result.ok) {
    revalidatePath(`/e/${code}`);
    await emitTopic(code, TOPIC[target.kind]);
  }
  return result;
}
