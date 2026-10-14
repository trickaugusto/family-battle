import "server-only";

import { sql } from "drizzle-orm";

import { isValidPin } from "../../game/identity";
import { withTx } from "../db";
import { hashPin } from "./pin-hash";

/**
 * Grava o PIN de 6 dígitos do admin do evento e limpa o bloqueio (R4). Só é
 * chamado pelo script `npm run admin:pin`, nunca pelo app.
 */
export async function setAdminPin(eventCode: string, pin: string): Promise<void> {
  if (!isValidPin(pin, "admin")) {
    throw new Error("PIN do admin precisa ter 6 dígitos.");
  }
  await withTx(async (tx) => {
    const hash = await hashPin(pin);
    const updated = await tx.execute<{ id: string }>(sql`
      update participants
      set pin_hash = ${hash}, pin_fails = 0, pin_locked_until = null
      where role = 'admin'
        and event_id = (select id from events where code = ${eventCode})
      returning id
    `);
    if (updated.length === 0) {
      throw new Error(`Nenhum admin para o evento ${eventCode}.`);
    }
  });
}
