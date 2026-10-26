import "server-only";

import { sql } from "drizzle-orm";

import { db } from "./db";

/** Uma ida ao banco: é a atividade que segura o projeto Free acordado (R3). */
export async function pingDatabase(): Promise<void> {
  await db.execute(sql`select 1`);
}

/**
 * Ping diário da Vercel Cron. A Vercel manda `Authorization: Bearer
 * ${CRON_SECRET}` sozinha; sem o segredo certo (ou sem segredo configurado)
 * responde 401 e nada toca o banco.
 */
export async function checkHealth(
  req: Request,
  secret: string | undefined,
  ping: () => Promise<void> = pingDatabase,
): Promise<Response> {
  const headers = { "cache-control": "no-store" };
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401, headers });
  }
  await ping();
  return Response.json({ ok: true }, { headers });
}
