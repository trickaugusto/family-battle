import "server-only";

import { sql } from "drizzle-orm";

import { lateJoinCredits } from "../../game/bonuses";
import { parseGameConfig } from "../../game/config";
import { isAtOrAfter } from "../../game/phases";
import { normalizeName, roleFromChoice, type RoleChoice } from "../../game/registration";
import type { Phase } from "../../game/types";
import { withTx, type Tx } from "../db";
import { bindDevice } from "../identity/device";
import { withIdempotency } from "../idempotency";
import { applyCoins } from "../ledger";

export type CreateResult =
  | { ok: true; participantId: string }
  | { ok: false; reason: "name_taken" | "invalid_name" | "event_not_found" | "closed" };

export interface CreateInput {
  authUid: string;
  eventCode: string;
  name: string;
  choice: RoleChoice;
  idempotencyKey: string;
  nowMs: number;
}

type EventRow = { id: string; family_id: string; phase: Phase; config: unknown };

async function loadEvent(tx: Tx, code: string): Promise<EventRow | null> {
  const rows = await tx.execute<EventRow>(sql`
    select id, family_id, phase, config from events where code = ${code}
  `);
  return rows[0] ?? null;
}

/** Cadastro aberto é recusado quando a fase já não cabe pra escolha. */
function registrationClosed(phase: Phase, choice: RoleChoice): boolean {
  // Cozinheiro só entra em setup; depois de draw_open o sorteio já rodou.
  if (choice === "cook") return phase !== "setup";
  // Convidado entra até o leilão; depois disso não há mais bônus coletivo a dar.
  return isAtOrAfter(phase, "closed");
}

async function insertParticipant(
  tx: Tx,
  ev: EventRow,
  name: string,
  choice: RoleChoice,
): Promise<{ ok: true; participantId: string } | { ok: false }> {
  const dup = await tx.execute<{ id: string }>(sql`
    select id from members where family_id = ${ev.family_id} and name = ${name}
  `);
  if (dup.length > 0) return { ok: false };

  const member = await tx.execute<{ id: string }>(sql`
    insert into members (family_id, name) values (${ev.family_id}, ${name}) returning id
  `);
  const memberId = member[0]!.id;

  const { role, cookStatus } = roleFromChoice(choice);
  const participant = await tx.execute<{ id: string }>(sql`
    insert into participants (event_id, member_id, role, cook_status)
    values (${ev.id}, ${memberId}, ${role}, ${cookStatus})
    returning id
  `);
  const participantId = participant[0]!.id;

  await tx.execute(sql`
    insert into wallets (participant_id, event_id, balance) values (${participantId}, ${ev.id}, 0)
  `);
  return { ok: true, participantId };
}

/**
 * Cadastro aberto pelo link (D7): cria member + participant + carteira,
 * credita os bônus coletivos já pagos (`lateJoinCredits`, B4) e vincula o
 * aparelho — tudo numa transação, protegido por `idempotencyKey`.
 */
export function createParticipant(input: CreateInput): Promise<CreateResult> {
  const name = normalizeName(input.name);
  if (name === null) return Promise.resolve({ ok: false, reason: "invalid_name" });

  return withTx(async (tx): Promise<CreateResult> => {
    const ev = await loadEvent(tx, input.eventCode);
    if (!ev) return { ok: false, reason: "event_not_found" };
    if (registrationClosed(ev.phase, input.choice)) return { ok: false, reason: "closed" };

    // A unicidade do nome é checada dentro do fn idempotente: assim um replay
    // da mesma chave devolve o resultado gravado em vez de re-checar o nome.
    // participant_id fica null na reserva: o participante ainda não existe
    // (ele é criado dentro do fn). A chave sozinha garante a idempotência.
    return withIdempotency(tx, input.idempotencyKey, null, async () => {
      const inserted = await insertParticipant(tx, ev, name, input.choice);
      if (!inserted.ok) return { ok: false, reason: "name_taken" } satisfies CreateResult;

      const config = parseGameConfig(ev.config);
      for (const c of lateJoinCredits(inserted.participantId, ev.phase, config)) {
        await applyCoins(tx, { participantId: c.participantId, amount: c.amount, reason: c.reason });
      }
      await bindDevice(tx, input.authUid, ev.id, inserted.participantId);
      return { ok: true, participantId: inserted.participantId } satisfies CreateResult;
    });
  });
}
