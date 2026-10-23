"use server";

import { revalidatePath } from "next/cache";

import { z } from "zod";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { advancePhase, type AdvanceResult } from "../phase/advance";
import { closeWindowNow, type CloseWindowResult } from "../phase/close-window";
import { drawNumbering, type NumberingResult } from "../phase/numbering";
import { advanceReveal, type AdvanceRevealResult } from "../phase/reveal";
import { advanceSchema } from "../preevent/schemas";
import { emitTopic } from "../../realtime/emit";

/** Organizador avança a fase. O `ALLOWED` do servidor decide quais transições valem. */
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
  if (result.ok) {
    revalidatePath(`/e/${code}/admin`);
    await emitTopic(code, "phase");
    await emitTopic(code, "wallet");
  }
  return result;
}

/** Organizador fecha a janela de apostas da fase atual antes do tempo (spec §4). */
export async function closeWindowNowAction(code: string): Promise<CloseWindowResult> {
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await closeWindowNow({ adminAuthUid: authUid, nowMs: Date.now() });
  if (result.ok) {
    revalidatePath(`/e/${code}/admin`);
    await emitTopic(code, "phase");
  }
  return result;
}

/** Organizador avança o sub-passo de suspense da revelação (B3). */
export async function advanceRevealAction(code: string): Promise<AdvanceRevealResult> {
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await advanceReveal({ adminAuthUid: authUid });
  if (result.ok) {
    revalidatePath(`/e/${code}/admin`);
    await emitTopic(code, "phase");
  }
  return result;
}

const numberingSchema = z.object({ confirm: z.boolean() });

/**
 * Organizador sorteia a numeração da degustação (ainda no check-in). Avisa por
 * `people`, que recarrega a lista do check-in no painel — os participantes não
 * veem os números até a degustação abrir.
 */
export async function drawNumberingAction(code: string, input: unknown): Promise<NumberingResult> {
  const parsed = numberingSchema.parse(input);
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return { ok: false, reason: "forbidden" };
  const result = await drawNumbering({ adminAuthUid: authUid, confirm: parsed.confirm, nowMs: Date.now() });
  if (result.ok) {
    revalidatePath(`/e/${code}/admin`);
    await emitTopic(code, "people");
  }
  return result;
}

