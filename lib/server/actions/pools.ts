"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import {
  addDessert,
  addIngredient,
  removeDessert,
  removeIngredient,
  type PoolAddResult,
  type PoolRemoveResult,
} from "../pools/pools";
import { addDessertSchema, addIngredientSchema, removeItemSchema } from "../preevent/schemas";

async function adminAuthUid(): Promise<string | null> {
  const client = await createSessionClient();
  return getAuthUid(client);
}

export async function addDessertAction(code: string, input: unknown): Promise<PoolAddResult> {
  const parsed = addDessertSchema.parse(input);
  const authUid = await adminAuthUid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await addDessert({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin/cadastros`);
  return result;
}

export async function addIngredientAction(code: string, input: unknown): Promise<PoolAddResult> {
  const parsed = addIngredientSchema.parse(input);
  const authUid = await adminAuthUid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await addIngredient({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin/cadastros`);
  return result;
}

export async function removeDessertAction(code: string, input: unknown): Promise<PoolRemoveResult> {
  const parsed = removeItemSchema.parse(input);
  const authUid = await adminAuthUid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await removeDessert({ adminAuthUid: authUid, id: parsed.id });
  if (result.ok) revalidatePath(`/e/${code}/admin/cadastros`);
  return result;
}

export async function removeIngredientAction(
  code: string,
  input: unknown,
): Promise<PoolRemoveResult> {
  const parsed = removeItemSchema.parse(input);
  const authUid = await adminAuthUid();
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await removeIngredient({ adminAuthUid: authUid, id: parsed.id });
  if (result.ok) revalidatePath(`/e/${code}/admin/cadastros`);
  return result;
}
