"use server";

import { revalidatePath } from "next/cache";

import { getAuthUid } from "../session";
import { createSessionClient } from "../supabase/session-client";
import {
  createSponsor,
  removeSponsor,
  setSponsorPaid,
  updateSponsor,
  type SponsorEditResult,
} from "../sponsors/manage";
import {
  setPaidSchema,
  sponsorIdSchema,
  sponsorInputSchema,
  updateSponsorSchema,
} from "../sponsors/schemas";
import { emitTopic } from "../../realtime/emit";

const FORBIDDEN = { ok: false, reason: "forbidden" } as const;

async function adminUid(): Promise<string | null> {
  return getAuthUid(await createSessionClient());
}

/**
 * Depois de mexer no patrocínio: recarrega os cadastros e avisa a TV e os
 * celulares pelo tópico `sponsors` (a faixa, o carrossel e o oferecimento
 * master saem dessa leitura).
 */
async function after(code: string, result: SponsorEditResult): Promise<SponsorEditResult> {
  if (result.ok) {
    revalidatePath(`/e/${code}/admin/cadastros`);
    await emitTopic(code, "sponsors");
  }
  return result;
}

export async function createSponsorAction(code: string, input: unknown): Promise<SponsorEditResult> {
  const parsed = sponsorInputSchema.parse(input);
  const uid = await adminUid();
  if (!uid) return FORBIDDEN;
  return after(code, await createSponsor({ adminAuthUid: uid, ...parsed }));
}

export async function updateSponsorAction(code: string, input: unknown): Promise<SponsorEditResult> {
  const parsed = updateSponsorSchema.parse(input);
  const uid = await adminUid();
  if (!uid) return FORBIDDEN;
  return after(code, await updateSponsor({ adminAuthUid: uid, ...parsed }));
}

export async function setSponsorPaidAction(code: string, input: unknown): Promise<SponsorEditResult> {
  const parsed = setPaidSchema.parse(input);
  const uid = await adminUid();
  if (!uid) return FORBIDDEN;
  return after(code, await setSponsorPaid({ adminAuthUid: uid, ...parsed }));
}

export async function removeSponsorAction(code: string, input: unknown): Promise<SponsorEditResult> {
  const parsed = sponsorIdSchema.parse(input);
  const uid = await adminUid();
  if (!uid) return FORBIDDEN;
  return after(code, await removeSponsor({ adminAuthUid: uid, ...parsed }));
}
