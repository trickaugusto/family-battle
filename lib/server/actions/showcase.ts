"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { buyListing, type BuyResult } from "../auction/buy";
import { setListing, type ListingResult } from "../auction/listing";
import { registerGift, type RegisterResult } from "../auction/register";
import { buySchema, listingSchema, registerSchema } from "../auction/schemas";
import { emitTopic } from "../../realtime/emit";

async function uid(): Promise<string | null> {
  return getAuthUid(await createSessionClient());
}

/** Dono registra o que era o presente ("O que era?"). */
export async function registerGiftAction(code: string, input: unknown): Promise<RegisterResult> {
  const parsed = registerSchema.parse(input);
  const authUid = await uid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await registerGift({ authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/vitrine`);
    await emitTopic(code, "auction");
  }
  return result;
}

/** Dono anuncia, muda o preço (`price`) ou tira da vitrine (`price = null`). */
export async function setListingAction(code: string, input: unknown): Promise<ListingResult> {
  const parsed = listingSchema.parse(input);
  const authUid = await uid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await setListing({ authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/vitrine`);
    await emitTopic(code, "auction");
  }
  return result;
}

/** Compra na vitrine pelo preço que o comprador viu (reconfirma se mudou). */
export async function buyListingAction(code: string, input: unknown): Promise<BuyResult> {
  const parsed = buySchema.parse(input);
  const authUid = await uid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await buyListing({ authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/vitrine`);
    await emitTopic(code, "auction");
    await emitTopic(code, "wallet");
  }
  return result;
}
