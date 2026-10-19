import "server-only";

import { sql } from "drizzle-orm";

import type { Tx } from "../db";

export type TvBindResult =
  | { ok: true; eventId: string }
  | { ok: false; reason: "not_found" | "device_is_participant" };

/**
 * Vincula o navegador da TV ao evento sem pareamento (D14): `kind='tv'` e
 * `participant_id` nulo. É esse nulo que faz a RLS esconder carteira,
 * bilhetes, notas e votos da TV — `current_participant_id()` não resolve.
 *
 * Um `auth_uid` aponta pra um evento por vez, então trocar de código move a
 * TV. Mas um aparelho que já é de uma pessoa **não** vira TV: senão abrir
 * `/tv/CODE` no celular de alguém apagaria o vínculo dele (e a sessão é um
 * cookie de 400 dias, então ele perderia o acesso sem entender por quê).
 */
export async function bindTvDevice(tx: Tx, authUid: string, eventCode: string): Promise<TvBindResult> {
  const events = await tx.execute<{ id: string }>(sql`
    select id from events where code = ${eventCode}
  `);
  const eventId = events[0]?.id;
  if (!eventId) return { ok: false, reason: "not_found" };

  const existing = await tx.execute<{ participant_id: string | null }>(sql`
    select participant_id from devices where auth_uid = ${authUid} for update
  `);
  if (existing[0] && existing[0].participant_id !== null) {
    return { ok: false, reason: "device_is_participant" };
  }

  await tx.execute(sql`
    insert into devices (auth_uid, event_id, participant_id, kind)
    values (${authUid}, ${eventId}, null, 'tv')
    on conflict (auth_uid) do update
      set event_id = excluded.event_id,
          participant_id = null,
          kind = 'tv'
  `);
  return { ok: true, eventId };
}
