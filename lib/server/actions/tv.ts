"use server";

import { revalidatePath } from "next/cache";

import { withTx } from "../db";
import { ensureAuthUid } from "../session";
import { bindTvDevice, type TvBindResult } from "../identity/tv-device";
import { codeSchema } from "../identity/schemas";

/**
 * "Conectar esta TV": o toque único que vincula o navegador da TV ao evento,
 * sem pareamento (D14). Precisa ser uma action — `ensureAuthUid` cria a sessão
 * anônima e grava o cookie httpOnly, o que uma leitura não pode fazer (senão a
 * prévia de um link geraria usuário à toa).
 */
export async function connectTvAction(code: string): Promise<TvBindResult> {
  const { code: eventCode } = codeSchema.parse({ code });
  const authUid = await ensureAuthUid();
  const result = await withTx((tx) => bindTvDevice(tx, authUid, eventCode));
  if (result.ok) revalidatePath(`/tv/${eventCode}`);
  return result;
}
