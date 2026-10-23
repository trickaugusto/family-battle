"use server";

import { revalidatePath } from "next/cache";

import { z } from "zod";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import { setAwardConfig, type AwardConfigResult } from "../awards/config";
import { emitTopic } from "../../realtime/emit";

const awardConfigSchema = z.object({
  kind: z.enum(["best_palate", "best_bettor", "fair_judge"]),
  sponsorId: z.uuid().nullable(),
  prizeText: z.string().trim().max(80).nullable(),
});

/**
 * Configura o patrocinador e o prêmio de um troféu (aba "Patrocinadores").
 * Prêmio vazio vira null. Avisa pelo tópico `sponsors`, que recarrega a aba e
 * a leitura do encerramento.
 */
export async function setAwardConfigAction(code: string, input: unknown): Promise<AwardConfigResult> {
  const parsed = awardConfigSchema.parse(input);
  const uid = await getAuthUid(await createSessionClient());
  if (!uid) return { ok: false, reason: "forbidden" };

  const result = await setAwardConfig({
    adminAuthUid: uid,
    kind: parsed.kind,
    sponsorId: parsed.sponsorId,
    prizeText: parsed.prizeText === "" ? null : parsed.prizeText,
  });
  if (result.ok) {
    revalidatePath(`/e/${code}/admin/cadastros`);
    await emitTopic(code, "sponsors");
  }
  return result;
}
