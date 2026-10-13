import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../db";

/**
 * Vincula o aparelho a um participante. Um auth_uid aponta pra um evento por
 * vez: entrar em outro evento substitui o vínculo.
 */
export async function bindDevice(
  tx: Tx,
  authUid: string,
  eventId: string,
  participantId: string,
): Promise<void> {
  await tx.execute(sql`
    insert into devices (auth_uid, event_id, participant_id, kind)
    values (${authUid}, ${eventId}, ${participantId}, 'participant')
    on conflict (auth_uid) do update
      set event_id = excluded.event_id,
          participant_id = excluded.participant_id,
          kind = excluded.kind
  `);
}
