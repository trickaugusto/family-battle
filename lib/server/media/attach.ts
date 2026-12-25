import "server-only";

import { sql } from "drizzle-orm";

import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";
import { mediaPath, type MediaKind } from "./paths";

/**
 * Quem pode pôr foto em quê (D16). O servidor é a autoridade: o cliente pede
 * um bilhete de upload pra um alvo, e aqui decidimos se o alvo é dele.
 *
 * - `sponsor-logo`: o organizador, num patrocinador do evento dele.
 * - `gift`: o **dono atual** do presente (quem comprou no leilão ou na vitrine).
 * - `dish`: o **cozinheiro** do prato ou o **organizador** do evento do prato
 *   (pra fotografar no check-in quando o cozinheiro não consegue).
 */

export type MediaTarget = { kind: MediaKind; id: string };

export type MediaResult =
  | { ok: true; path: string }
  | { ok: false; reason: "forbidden" | "not_found" };

const FORBIDDEN = { ok: false, reason: "forbidden" } as const;
const NOT_FOUND = { ok: false, reason: "not_found" } as const;

/** Participante do aparelho e o evento dele. */
async function bound(tx: Tx, authUid: string): Promise<{ participantId: string; eventId: string } | null> {
  const rows = await tx.execute<{ participant_id: string; event_id: string }>(sql`
    select p.id as participant_id, e.id as event_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    where d.auth_uid = ${authUid}
  `);
  const row = rows[0];
  return row ? { participantId: row.participant_id, eventId: row.event_id } : null;
}

/** O alvo é do requisitante? Devolve o evento dono do alvo. */
async function ownedEventId(tx: Tx, authUid: string, target: MediaTarget): Promise<string | null> {
  if (target.kind === "sponsor-logo") {
    const eventId = await adminEventId(tx, authUid);
    if (!eventId) return null;
    const rows = await tx.execute<{ id: string }>(sql`
      select id from sponsors where id = ${target.id} and event_id = ${eventId}
    `);
    return rows.length > 0 ? eventId : null;
  }

  const me = await bound(tx, authUid);
  if (!me) return null;

  if (target.kind === "gift") {
    const rows = await tx.execute<{ id: string }>(sql`
      select a.id
      from auction_items a
      join games g on g.id = a.game_id
      where a.id = ${target.id} and a.owner_id = ${me.participantId} and g.event_id = ${me.eventId}
    `);
    return rows.length > 0 ? me.eventId : null;
  }

  return dishEventId(tx, authUid, me, target.id);
}

/** Prato do evento do requisitante, sendo ele o cozinheiro ou o organizador. */
async function dishEventId(
  tx: Tx,
  authUid: string,
  me: { participantId: string; eventId: string },
  dishId: string,
): Promise<string | null> {
  const isAdmin = (await adminEventId(tx, authUid)) === me.eventId;
  const rows = await tx.execute<{ id: string }>(sql`
    select d.id
    from dishes d
    join dish_secrets ds on ds.dish_id = d.id
    join games g on g.id = d.game_id
    where d.id = ${dishId} and g.event_id = ${me.eventId}
      and (${isAdmin} or ds.cook_id = ${me.participantId})
  `);
  return rows.length > 0 ? me.eventId : null;
}

/**
 * Confere a posse e devolve o caminho onde a foto do alvo deve morar. É o
 * único lugar que decide um caminho de upload — o cliente nunca escolhe.
 */
export function resolveUploadPath(authUid: string, target: MediaTarget): Promise<MediaResult> {
  return withTx(async (tx) => {
    const eventId = await ownedEventId(tx, authUid, target);
    if (!eventId) return FORBIDDEN;
    return { ok: true, path: mediaPath(eventId, target.kind, target.id) };
  });
}

/**
 * Grava o caminho da foto na linha do alvo, depois que o upload terminou.
 * Confere a posse de novo (o bilhete pode ter sido pedido e o dono mudado).
 */
export function attachMedia(authUid: string, target: MediaTarget): Promise<MediaResult> {
  return withTx(async (tx) => {
    const eventId = await ownedEventId(tx, authUid, target);
    if (!eventId) return FORBIDDEN;
    const path = mediaPath(eventId, target.kind, target.id);

    const updated =
      target.kind === "sponsor-logo"
        ? await tx.execute<{ id: string }>(sql`
            update sponsors set logo_path = ${path} where id = ${target.id} returning id
          `)
        : target.kind === "gift"
          ? await tx.execute<{ id: string }>(sql`
              update auction_items set opened_photo_path = ${path} where id = ${target.id} returning id
            `)
          : await tx.execute<{ id: string }>(sql`
              update dishes set photo_path = ${path} where id = ${target.id} returning id
            `);

    if (updated.length === 0) return NOT_FOUND;
    return { ok: true, path };
  });
}
