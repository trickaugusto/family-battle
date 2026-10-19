import { randomUUID } from "node:crypto";

import { newCode, queryTestDb } from "../../db/helpers";

/** Seeders do leilão compartilhados pelos testes de `lib/server/auction/*`. */

export const NOW = 1_700_000_000_000;

export interface AuctionEnv {
  eventId: string;
  familyId: string;
  battleId: string;
  auctionId: string;
  adminId: string;
  adminAuthUid: string;
}

export interface Person {
  id: string;
  authUid: string;
}

/** Evento na fase pedida, com os dois jogos e o admin (com aparelho e carteira). */
export async function seedAuctionEvent(phase: string, adminBalance = 0): Promise<AuctionEnv> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', '${phase}') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  const [auction] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'auction') returning id`,
  );
  const env = {
    eventId: ev!.id,
    familyId: fam!.id,
    battleId: battle!.id,
    auctionId: auction!.id,
    adminId: "",
    adminAuthUid: "",
  };
  const admin = await addPerson(env, "Pat", "admin", adminBalance);
  return { ...env, adminId: admin.id, adminAuthUid: admin.authUid };
}

/** Participante com aparelho vinculado e carteira (saldo inicial lançado no ledger). */
export async function addPerson(
  env: Pick<AuctionEnv, "eventId" | "familyId">,
  name: string,
  role: "admin" | "cook" | "guest" = "guest",
  balance = 0,
  authUid: string = randomUUID(),
): Promise<Person> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', '${role}') returning id`,
  );
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
  );
  await queryTestDb(
    `insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', ${balance})`,
  );
  if (balance > 0) {
    await queryTestDb(
      `insert into coin_ledger (participant_id, amount, reason) values ('${p!.id}', ${balance}, 'start')`,
    );
  }
  return { id: p!.id, authUid };
}

/** Presentes nº 1..n na fila (queue_pos = número), lance inicial `startBid`. */
export async function addItems(env: AuctionEnv, count: number, startBid = 10): Promise<string[]> {
  const ids: string[] = [];
  for (let n = 1; n <= count; n++) {
    const [row] = await queryTestDb<{ id: string }>(
      `insert into auction_items (game_id, number, queue_pos, start_bid) values ('${env.auctionId}', ${n}, ${n}, ${startBid}) returning id`,
    );
    ids.push(row!.id);
  }
  return ids;
}

/** Presente já vendido pra `ownerId` (com nome registrado, opcional, e anúncio, opcional). */
export async function addSoldItem(
  env: AuctionEnv,
  number: number,
  ownerId: string,
  opts: { price?: number; name?: string | null; listedPrice?: number | null } = {},
): Promise<string> {
  const name = opts.name === undefined || opts.name === null ? "null" : `'${opts.name}'`;
  const listed = opts.listedPrice ?? null;
  const [row] = await queryTestDb<{ id: string }>(
    `insert into auction_items (game_id, number, queue_pos, start_bid, status, buyer_id, owner_id, price, sold_at, opened_name, listed_price)
     values ('${env.auctionId}', ${number}, ${number}, 10, 'sold', '${ownerId}', '${ownerId}', ${opts.price ?? 20},
             now(), ${name}, ${listed === null ? "null" : listed}) returning id`,
  );
  return row!.id;
}

export async function setPhase(env: AuctionEnv, phase: string): Promise<void> {
  await queryTestDb(`update events set phase = '${phase}' where id = '${env.eventId}'`);
}

export async function balanceOf(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ balance: number }>(
    `select balance from wallets where participant_id = '${participantId}'`,
  );
  return rows[0]!.balance;
}

export async function ledgerSum(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ s: number }>(
    `select coalesce(sum(amount), 0)::int as s from coin_ledger where participant_id = '${participantId}'`,
  );
  return rows[0]!.s;
}

export type ItemRow = {
  id: string;
  number: number;
  queue_pos: number;
  start_bid: number;
  status: string;
  pass_count: number;
  buyer_id: string | null;
  owner_id: string | null;
  price: number | null;
  opened_name: string | null;
  listed_price: number | null;
  sold_at: Date | null;
  passed_at: Date | null;
};

export async function items(env: AuctionEnv): Promise<ItemRow[]> {
  return [
    ...(await queryTestDb<ItemRow>(
      `select id, number, queue_pos, start_bid, status, pass_count, buyer_id, owner_id, price, opened_name, listed_price, sold_at, passed_at
       from auction_items where game_id = '${env.auctionId}' order by number`,
    )),
  ];
}
