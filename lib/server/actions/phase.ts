"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { advancePhase, type AdvanceResult } from "../phase/advance";
import { advanceSchema } from "../preevent/schemas";

/** Organizador avança a fase (só setup→draw_open→draw_closed neste plano). */
export async function advancePhaseAction(code: string, input: unknown): Promise<AdvanceResult> {
  const parsed = advanceSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await advancePhase({
    adminAuthUid: authUid,
    to: parsed.to,
    confirm: parsed.confirm,
    nowMs: Date.now(),
  });
  if (result.ok) revalidatePath(`/e/${code}/admin`);
  return result;
}
