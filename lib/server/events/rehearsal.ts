import "server-only";

import { sql } from "drizzle-orm";

import { DEFAULT_CONFIG } from "../../game/config";
import { db } from "../db";
import { setAdminPin } from "../identity/admin-pin";
import { MEDIA_BUCKET, MEDIA_KINDS } from "../media/paths";
import { createServiceClient } from "../supabase/service-client";
import { createEvent } from "./create-event";
import { seedPools } from "./seed-pools";

/** O ensaio em produção é sempre o evento `TEST` (o mock `NTAU` nunca sobe). */
export const REHEARSAL_CODE = "TEST";
const REHEARSAL_NAME = "Ensaio";
const ONE_MINUTE_MS = 60_000;

/**
 * Cria o evento `TEST` do ensaio: família, evento e admin "Ensaio", config
 * canônica com as janelas de aposta de 1 min, PIN do admin e os pools de
 * exemplo (dão pra até 9 cozinheiros). As pessoas do ensaio entram pelo link,
 * como no Natal. Recusa se o `TEST` já existir.
 */
export async function createRehearsal(adminPin: string): Promise<{ eventId: string }> {
  if (await findEvent(REHEARSAL_CODE)) {
    throw new Error(`O evento ${REHEARSAL_CODE} já existe; rode o delete antes.`);
  }
  const { eventId } = await createEvent({
    familyName: REHEARSAL_NAME,
    eventName: REHEARSAL_NAME,
    code: REHEARSAL_CODE,
    adminName: REHEARSAL_NAME,
    config: { ...DEFAULT_CONFIG, windows: { qualifMs: ONE_MINUTE_MS, finalMs: ONE_MINUTE_MS } },
  });
  await setAdminPin(REHEARSAL_CODE, adminPin);
  await seedPools(REHEARSAL_CODE);
  return { eventId };
}

/**
 * Apaga o ensaio: os objetos do evento no bucket `event-media` e a família
 * (a cascata leva evento, participantes, carteiras, ledger e jogos). Só aceita
 * o código `TEST` — nunca apaga o evento de verdade.
 */
export async function deleteRehearsal(code: string): Promise<void> {
  if (code !== REHEARSAL_CODE) {
    throw new Error(`Recusado: o delete só apaga o ${REHEARSAL_CODE} (recebi ${code}).`);
  }
  const ev = await findEvent(code);
  if (!ev) throw new Error(`O evento ${code} não existe.`);
  await removeEventMedia(ev.id);
  await db.execute(sql`delete from families where id = ${ev.familyId}`);
}

async function findEvent(code: string): Promise<{ id: string; familyId: string } | null> {
  const rows = await db.execute<{ id: string; family_id: string }>(
    sql`select id, family_id from events where code = ${code}`,
  );
  const row = rows[0];
  return row ? { id: row.id, familyId: row.family_id } : null;
}

/** Os caminhos são `<evento>/<tipo>/<id>.jpg` (D16): uma listagem por tipo basta. */
async function removeEventMedia(eventId: string): Promise<void> {
  const bucket = createServiceClient().storage.from(MEDIA_BUCKET);
  for (const kind of MEDIA_KINDS) {
    const folder = `${eventId}/${kind}`;
    const { data, error } = await bucket.list(folder, { limit: 1000 });
    if (error) throw new Error(`storage list ${folder}: ${error.message}`);
    const paths = (data ?? []).map((f) => `${folder}/${f.name}`);
    if (paths.length === 0) continue;
    const removed = await bucket.remove(paths);
    if (removed.error) throw new Error(`storage remove ${folder}: ${removed.error.message}`);
  }
}
