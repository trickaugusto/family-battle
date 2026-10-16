"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import {
  addGift,
  randomizeStartBids,
  removeLastGift,
  stepGiftStartBid,
  type GiftEditResult,
} from "../auction/gifts";
import { stepStartBidSchema } from "../auction/schemas";
import { emitTopic } from "../../realtime/emit";

async function adminUid(): Promise<string | null> {
  return getAuthUid(await createSessionClient());
}

/** Depois de mexer nos presentes: recarrega o painel e avisa os celulares. */
async function afterGiftEdit(code: string, result: GiftEditResult): Promise<GiftEditResult> {
  if (result.ok) {
    revalidatePath(`/e/${code}/admin/presentes`);
    await emitTopic(code, "auction");
  }
  return result;
}

/** Organizador adiciona um "Presente nº N" (lance sorteado na faixa). */
export async function addGiftAction(code: string): Promise<GiftEditResult> {
  const uid = await adminUid();
  if (!uid) return { ok: false, reason: "forbidden" };
  return afterGiftEdit(code, await addGift({ adminAuthUid: uid }));
}

/** Organizador tira o presente de maior número (só antes do leilão). */
export async function removeLastGiftAction(code: string): Promise<GiftEditResult> {
  const uid = await adminUid();
  if (!uid) return { ok: false, reason: "forbidden" };
  return afterGiftEdit(code, await removeLastGift({ adminAuthUid: uid }));
}

/** "Gerar valores aleatoriamente" pra todos os presentes. */
export async function randomizeStartBidsAction(code: string): Promise<GiftEditResult> {
  const uid = await adminUid();
  if (!uid) return { ok: false, reason: "forbidden" };
  return afterGiftEdit(code, await randomizeStartBids({ adminAuthUid: uid }));
}

/** −/+ no lance inicial de um presente. */
export async function stepGiftStartBidAction(code: string, input: unknown): Promise<GiftEditResult> {
  const parsed = stepStartBidSchema.parse(input);
  const uid = await adminUid();
  if (!uid) return { ok: false, reason: "forbidden" };
  return afterGiftEdit(code, await stepGiftStartBid({ adminAuthUid: uid, ...parsed }));
}
