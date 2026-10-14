"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { drawItem, rerollItem, type DrawResult, type RerollResult } from "../draw/draw";
import { drawSchema } from "../preevent/schemas";

export async function drawAction(code: string, input: unknown): Promise<DrawResult> {
  const parsed = drawSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await drawItem({ authUid, kind: parsed.kind, nowMs: Date.now() });
  if (result.ok) revalidatePath(`/e/${code}/sorteio`);
  return result;
}

export async function rerollAction(code: string, input: unknown): Promise<RerollResult> {
  const parsed = drawSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await rerollItem({ authUid, kind: parsed.kind, nowMs: Date.now() });
  if (result.ok) revalidatePath(`/e/${code}/sorteio`);
  return result;
}
