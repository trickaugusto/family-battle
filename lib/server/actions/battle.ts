"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { setCheckin, type SetCheckinResult } from "../battle/checkin";
import { setCheckinSchema } from "../battle/schemas";

/** Organizador marca o check-in de um prato (confirmed/absent/pending). */
export async function setCheckinAction(code: string, input: unknown): Promise<SetCheckinResult> {
  const parsed = setCheckinSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await setCheckin({ adminAuthUid: authUid, ...parsed });
  if (result.ok) revalidatePath(`/e/${code}/admin`);
  return result;
}
