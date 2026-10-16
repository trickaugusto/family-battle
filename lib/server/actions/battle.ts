"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { setCheckin, type SetCheckinResult } from "../battle/checkin";
import { saveRating, type SaveRatingResult } from "../battle/rating";
import { placeBet, type PlaceBetResult } from "../battle/bet";
import { saveFinalVote, type SaveFinalVoteResult } from "../battle/final-vote";
import { finalVoteSchema, placeBetSchema, saveRatingSchema, setCheckinSchema } from "../battle/schemas";
import { emitTopic } from "../../realtime/emit";

/** Organizador marca o check-in de um prato (confirmed/absent/pending). */
export async function setCheckinAction(code: string, input: unknown): Promise<SetCheckinResult> {
  const parsed = setCheckinSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await setCheckin({ adminAuthUid: authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/admin`);
    await emitTopic(code, "people");
  }
  return result;
}

/** Participante salva (ou corrige) a nota de um prato na degustação. */
export async function saveRatingAction(code: string, input: unknown): Promise<SaveRatingResult> {
  const parsed = saveRatingSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await saveRating({ authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/degustacao`);
    await emitTopic(code, "votes");
    if (result.complete) await emitTopic(code, "wallet");
  }
  return result;
}

/** Participante trava uma aposta. Reusa a reconfirmação de odd do servidor (R6). */
export async function placeBetAction(code: string, input: unknown): Promise<PlaceBetResult> {
  const parsed = placeBetSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await placeBet({ authUid, ...parsed, nowMs: Date.now() });
  if (result.ok) {
    revalidatePath(`/e/${code}/apostas`);
    await emitTopic(code, "bets");
    await emitTopic(code, "wallet");
  }
  return result;
}

/** Participante vota na final (entre os 2 finalistas). */
export async function saveFinalVoteAction(code: string, input: unknown): Promise<SaveFinalVoteResult> {
  const parsed = finalVoteSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await saveFinalVote({ authUid, ...parsed });
  if (result.ok) {
    revalidatePath(`/e/${code}/final`);
    await emitTopic(code, "votes");
  }
  return result;
}
