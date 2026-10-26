import "server-only";

import { sql } from "drizzle-orm";

import { DEFAULT_CONFIG, type GameConfig } from "../../game/config";
import { normalizeEventCode } from "../../game/identity";
import { withTx } from "../db";

export interface CreateEventInput {
  familyName: string;
  eventName: string;
  code: string;
  adminName: string;
  /** Config do evento; sem ela, a canônica (`DEFAULT_CONFIG`). O ensaio troca as janelas. */
  config?: GameConfig;
}

/**
 * Cria um evento do zero por script (bootstrap de produção, sem depender do
 * seed): família, evento (fase setup, config canônica), jogos battle+auction,
 * participante admin sem PIN e a carteira dele. O PIN do admin vem depois pelo
 * `npm run admin:pin`. Lança se o código for inválido ou já existir.
 */
export function createEvent(input: CreateEventInput): Promise<{ eventId: string; code: string }> {
  const code = normalizeEventCode(input.code);
  if (!code) return Promise.reject(new Error(`código inválido: ${input.code}`));

  return withTx(async (tx) => {
    const fam = await tx.execute<{ id: string }>(sql`
      insert into families (name) values (${input.familyName}) returning id
    `);
    const familyId = fam[0]!.id;

    const ev = await tx.execute<{ id: string }>(sql`
      insert into events (family_id, name, code, phase, config)
      values (${familyId}, ${input.eventName}, ${code}, 'setup', ${JSON.stringify(input.config ?? DEFAULT_CONFIG)}::jsonb)
      returning id
    `);
    const eventId = ev[0]!.id;

    await tx.execute(sql`insert into games (event_id, type) values (${eventId}, 'battle')`);
    await tx.execute(sql`insert into games (event_id, type) values (${eventId}, 'auction')`);

    const member = await tx.execute<{ id: string }>(sql`
      insert into members (family_id, name) values (${familyId}, ${input.adminName}) returning id
    `);
    const admin = await tx.execute<{ id: string }>(sql`
      insert into participants (event_id, member_id, role) values (${eventId}, ${member[0]!.id}, 'admin')
      returning id
    `);
    await tx.execute(sql`
      insert into wallets (participant_id, event_id, balance) values (${admin[0]!.id}, ${eventId}, 0)
    `);

    return { eventId, code };
  });
}
