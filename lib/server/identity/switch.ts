import "server-only";

import { sql } from "drizzle-orm";

import { withTx } from "../db";

/** Trocar de pessoa: desfaz só o vínculo deste aparelho (B1). */
export function switchPerson(authUid: string): Promise<void> {
  return withTx(async (tx) => {
    await tx.execute(sql`delete from devices where auth_uid = ${authUid}`);
  });
}
