import "server-only";

import { sql } from "drizzle-orm";

import { withTx, type Tx } from "../db";
import { adminEventId } from "../identity/admin";
import type { SponsorTier } from "../read/sponsors";

/** Teto de patrocinadores por evento (a brincadeira tem 4 cotas, não 100). */
export const MAX_SPONSORS = 20;

export type SponsorEditResult =
  | { ok: true; sponsorId: string }
  | { ok: false; reason: "forbidden" | "entrance_taken" | "not_found" | "limit" };

export interface SponsorInput {
  name: string;
  slogan: string | null;
  tier: SponsorTier;
  priceCents: number | null;
}

const UNIQUE_VIOLATION = "23505";

/**
 * Violação do índice `sponsors_entrance_unique` (a cota de entrada é
 * exclusiva). O erro do postgres pode vir embrulhado pelo Drizzle, com o
 * código na causa — mesmo cuidado de `insertMemberUnique`.
 */
function isEntranceTaken(err: unknown): boolean {
  const has = (e: unknown): boolean =>
    typeof e === "object" && e !== null && "code" in e && e.code === UNIQUE_VIOLATION;
  if (has(err)) return true;
  return typeof err === "object" && err !== null && "cause" in err
    ? has((err as { cause: unknown }).cause)
    : false;
}

/**
 * Roda a escrita num SAVEPOINT (transação aninhada do Drizzle): no 23505 da
 * cota de entrada, o rollback volta ao savepoint e a transação externa segue
 * utilizável — sem ele, qualquer erro de constraint aborta tudo e o retorno
 * `entrance_taken` nunca chegaria a commitar. Mesmo esquema de
 * `insertMemberUnique` (Plano 4).
 */
async function inSavepoint(
  tx: Tx,
  fn: (sp: Tx) => Promise<string | null>,
): Promise<SponsorEditResult> {
  try {
    const id = await tx.transaction(async (sp) => fn(sp));
    if (id === null) return { ok: false, reason: "not_found" };
    return { ok: true, sponsorId: id };
  } catch (err) {
    if (isEntranceTaken(err)) return { ok: false, reason: "entrance_taken" };
    throw err;
  }
}

/** Roda `fn` como organizador do evento, ou recusa. */
function asAdmin<T extends { ok: boolean }>(
  adminAuthUid: string,
  forbidden: T,
  fn: (tx: Tx, eventId: string) => Promise<T>,
): Promise<T> {
  return withTx(async (tx) => {
    const eventId = await adminEventId(tx, adminAuthUid);
    if (!eventId) return forbidden;
    return fn(tx, eventId);
  });
}

const FORBIDDEN = { ok: false, reason: "forbidden" } as const;

/**
 * Cadastra um patrocinador. Nasce **não pago** de propósito: o pagamento é em
 * dinheiro, fora do app, e só patrocinador pago aparece na TV e no celular.
 */
export function createSponsor(input: SponsorInput & { adminAuthUid: string }): Promise<SponsorEditResult> {
  return asAdmin<SponsorEditResult>(input.adminAuthUid, FORBIDDEN, async (tx, eventId) => {
    const [count] = await tx.execute<{ n: number }>(sql`
      select count(*)::int as n from sponsors where event_id = ${eventId}
    `);
    if ((count?.n ?? 0) >= MAX_SPONSORS) return { ok: false, reason: "limit" };

    return inSavepoint(tx, async (sp) => {
      const rows = await sp.execute<{ id: string }>(sql`
        insert into sponsors (event_id, name, slogan, tier, price_cents)
        values (${eventId}, ${input.name}, ${input.slogan}, ${input.tier}, ${input.priceCents})
        returning id
      `);
      return rows[0]!.id;
    });
  });
}

/** Edita nome, slogan, cota e preço. O logo tem ação própria (mídia). */
export function updateSponsor(
  input: SponsorInput & { adminAuthUid: string; sponsorId: string },
): Promise<SponsorEditResult> {
  return asAdmin<SponsorEditResult>(input.adminAuthUid, FORBIDDEN, async (tx, eventId) => {
    return inSavepoint(tx, async (sp) => {
      const rows = await sp.execute<{ id: string }>(sql`
        update sponsors
        set name = ${input.name}, slogan = ${input.slogan},
            tier = ${input.tier}, price_cents = ${input.priceCents}
        where id = ${input.sponsorId} and event_id = ${eventId}
        returning id
      `);
      return rows[0]?.id ?? null;
    });
  });
}

/** "Pagou?" — o único campo que muda o que o evento inteiro vê. */
export function setSponsorPaid(input: {
  adminAuthUid: string;
  sponsorId: string;
  paid: boolean;
}): Promise<SponsorEditResult> {
  return asAdmin<SponsorEditResult>(input.adminAuthUid, FORBIDDEN, async (tx, eventId) => {
    const rows = await tx.execute<{ id: string }>(sql`
      update sponsors set paid = ${input.paid}
      where id = ${input.sponsorId} and event_id = ${eventId}
      returning id
    `);
    if (rows.length === 0) return { ok: false, reason: "not_found" };
    return { ok: true, sponsorId: rows[0]!.id };
  });
}

export function removeSponsor(input: {
  adminAuthUid: string;
  sponsorId: string;
}): Promise<SponsorEditResult> {
  return asAdmin<SponsorEditResult>(input.adminAuthUid, FORBIDDEN, async (tx, eventId) => {
    const rows = await tx.execute<{ id: string }>(sql`
      delete from sponsors where id = ${input.sponsorId} and event_id = ${eventId}
      returning id
    `);
    if (rows.length === 0) return { ok: false, reason: "not_found" };
    return { ok: true, sponsorId: rows[0]!.id };
  });
}
