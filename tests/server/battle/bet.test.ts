import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { placeBet } from "../../../lib/server/battle/bet";
import { BP, baseOddBp, quoteOdd } from "../../../lib/game/odds";
import { driftAt } from "../../../lib/game/drift";

const NOW = 1_700_000_000_000;

interface Env {
  eventId: string;
  familyId: string;
  battleId: string;
  marketId: string;
  options: string[];
}

interface Person {
  participantId: string;
  authUid: string;
}

async function seedQualifMarket(opts: { balance?: number } = {}): Promise<{ env: Env; bettor: Person }> {
  const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
  const [ev] = await queryTestDb<{ id: string }>(
    `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'qualif_betting') returning id`,
  );
  const [battle] = await queryTestDb<{ id: string }>(
    `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
  );
  // Janela aberta: abre em NOW-30s (fora do 1º minuto de bônus → bônus +30 ainda ativo),
  // fecha em NOW+10min.
  await queryTestDb(
    `insert into bet_windows (game_id, stage, opens_at, closes_at)
     values ('${battle!.id}', 'qualif', to_timestamp((${NOW} - 30000) / 1000.0), to_timestamp((${NOW} + 600000) / 1000.0))`,
  );
  const [market] = await queryTestDb<{ id: string }>(
    `insert into markets (game_id, stage, kind) values ('${battle!.id}', 'qualif', 'leader') returning id`,
  );
  // 3 opções (pratos), cada uma com a semente 10.
  const options: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin) values ('${battle!.id}', 'confirmed') returning id`,
    );
    const [opt] = await queryTestDb<{ id: string }>(
      `insert into market_options (market_id, dish_id, staked_total, real_staked)
       values ('${market!.id}', '${dish!.id}', 10, 0) returning id`,
    );
    options.push(opt!.id);
  }
  const env: Env = {
    eventId: ev!.id,
    familyId: fam!.id,
    battleId: battle!.id,
    marketId: market!.id,
    options,
  };
  const bettor = await addPerson(env, "Lu", "guest", opts.balance ?? 500);
  return { env, bettor };
}

async function addPerson(env: Env, name: string, role: string, balance: number): Promise<Person> {
  const [m] = await queryTestDb<{ id: string }>(
    `insert into members (family_id, name) values ('${env.familyId}', '${name}-${randomUUID()}') returning id`,
  );
  const [p] = await queryTestDb<{ id: string }>(
    `insert into participants (event_id, member_id, role) values ('${env.eventId}', '${m!.id}', '${role}') returning id`,
  );
  await queryTestDb(
    `insert into wallets (participant_id, event_id, balance) values ('${p!.id}', '${env.eventId}', ${balance})`,
  );
  const authUid = randomUUID();
  await queryTestDb(
    `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${env.eventId}', '${p!.id}', 'participant')`,
  );
  return { participantId: p!.id, authUid };
}

/** Odd que a tela mostra pra 1ª opção agora (stake 0, mesma conta do cliente). */
async function oddShownNow(env: Env): Promise<number> {
  const [w] = await queryTestDb<{ opens_ms: string }>(
    `select (extract(epoch from opens_at) * 1000)::bigint::text as opens_ms from bet_windows where game_id = '${env.battleId}'`,
  );
  return quoteOdd({ marketTotal: 30, optionTotal: 10, slots: 1, stake: 0, elapsedMs: NOW - Number(w!.opens_ms), boosted: false }).oddBp;
}

async function balanceOf(participantId: string): Promise<number> {
  const rows = await queryTestDb<{ balance: number }>(
    `select balance from wallets where participant_id = '${participantId}'`,
  );
  return rows[0]!.balance;
}

async function optionTotal(optionId: string): Promise<number> {
  const rows = await queryTestDb<{ staked_total: number; real_staked: number }>(
    `select staked_total, real_staked from market_options where id = '${optionId}'`,
  );
  return rows[0]!.staked_total;
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("placeBet", () => {
  it("should lock the odd with the drift of the interval of the bet", async () => {
    const { env, bettor } = await seedQualifMarket();
    const SEED = 987_654_321;
    await queryTestDb(`update bet_windows set boost_seed = ${SEED} where game_id = '${env.battleId}'`);
    const elapsed = 30_000;
    const base = baseOddBp({ marketTotal: 30, optionTotal: 10, slots: 1 });
    const drift = driftAt(SEED, env.options[0]!, elapsed, base).pct;
    const expected = quoteOdd({ marketTotal: 30, optionTotal: 10, slots: 1, stake: 50, elapsedMs: elapsed, boosted: false, driftPct: drift });
    const result = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    const [bet] = await queryTestDb<{ locked_odd: string }>(`select locked_odd::text from bets where participant_id = '${bettor.participantId}'`);
    expect(Math.round(Number(bet!.locked_odd) * BP)).toBe(expected.oddBp);
  });

  it("should lock the odd shown on screen, without the own stake shrinking it (D23)", async () => {
    const { env, bettor } = await seedQualifMarket();
    const shown = await oddShownNow(env);
    const result = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 100,
      expectedOddBp: shown,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.oddBp).toBe(shown);
    expect(result.payout).toBe(Math.floor((100 * shown) / BP));
  });

  it("should lock a ticket, debit the stake and bump the option totals", async () => {
    const { env, bettor } = await seedQualifMarket();
    const result = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP, // 1.0x: nunca força reconfirmação
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await balanceOf(bettor.participantId)).toBe(450);
    expect(await optionTotal(env.options[0]!)).toBe(60); // 10 semente + 50
    const bets = await queryTestDb<{ stake: number; locked_odd: string }>(
      `select stake, locked_odd from bets where participant_id = '${bettor.participantId}'`,
    );
    expect(bets).toHaveLength(1);
    expect(bets[0]!.stake).toBe(50);
  });

  it("should ask to reconfirm when the odd dropped below the expected one", async () => {
    const { env, bettor } = await seedQualifMarket();
    // expectedOdd altíssima (10x em bp): a odd real vai ser menor → reconfirma.
    const result = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: 100_000,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("reconfirm");
    // Nada gravado: saldo e totais intactos.
    expect(await balanceOf(bettor.participantId)).toBe(500);
    expect(await optionTotal(env.options[0]!)).toBe(10);
  });

  it("should refuse a second bet in the same market", async () => {
    const { env, bettor } = await seedQualifMarket();
    await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    const again = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[1]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(again.ok).toBe(false);
    if (again.ok) return;
    expect(again.reason).toBe("already_bet");
  });

  it("should refuse a stake above the balance", async () => {
    const { env, bettor } = await seedQualifMarket({ balance: 30 });
    const result = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("insufficient_balance");
  });

  it("should return the same ticket for a replayed idempotency key without a second effect", async () => {
    const { env, bettor } = await seedQualifMarket();
    const key = randomUUID();
    const first = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: key,
      nowMs: NOW,
    });
    const replay = await placeBet({
      authUid: bettor.authUid,
      optionId: env.options[0]!,
      stake: 50,
      expectedOddBp: BP,
      idempotencyKey: key,
      nowMs: NOW,
    });
    expect(first.ok && replay.ok).toBe(true);
    expect(await balanceOf(bettor.participantId)).toBe(450); // debitado uma vez só
    const bets = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from bets where participant_id = '${bettor.participantId}'`,
    );
    expect(Number(bets[0]!.n)).toBe(1);
  });

  it("should keep option totals exact under 20 concurrent bets and never go negative", async () => {
    const { env } = await seedQualifMarket();
    const bettors: Person[] = [];
    for (let i = 0; i < 20; i += 1) bettors.push(await addPerson(env, `B${i}`, "guest", 100));
    await Promise.all(
      bettors.map((b) =>
        placeBet({
          authUid: b.authUid,
          optionId: env.options[0]!,
          stake: 10,
          expectedOddBp: 11_000, // odd mínima: nunca reconfirma
          idempotencyKey: randomUUID(),
          nowMs: NOW,
        }),
      ),
    );
    // 10 semente + 20 × 10 = 210.
    expect(await optionTotal(env.options[0]!)).toBe(210);
    const neg = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from wallets where event_id = '${env.eventId}' and balance < 0`,
    );
    expect(Number(neg[0]!.n)).toBe(0);
    const betCount = await queryTestDb<{ n: string }>(
      `select count(*)::text as n from bets where market_id = '${env.marketId}'`,
    );
    expect(Number(betCount[0]!.n)).toBe(20);
  });

  it("should serialize concurrent bets on different options so odds use a fresh market total", async () => {
    const { env } = await seedQualifMarket();
    const a = await addPerson(env, "A", "guest", 100);
    const b = await addPerson(env, "B", "guest", 100);
    // Apostas simultâneas em OPÇÕES DIFERENTES do mesmo mercado.
    await Promise.all([
      placeBet({
        authUid: a.authUid,
        optionId: env.options[0]!,
        stake: 100,
        expectedOddBp: 11_000,
        idempotencyKey: randomUUID(),
        nowMs: NOW,
      }),
      placeBet({
        authUid: b.authUid,
        optionId: env.options[1]!,
        stake: 100,
        expectedOddBp: 11_000,
        idempotencyKey: randomUUID(),
        nowMs: NOW,
      }),
    ]);
    // Mercado começa com 3×10 de semente = 30; +100 +100 = 230.
    const [sum] = await queryTestDb<{ total: string }>(
      `select coalesce(sum(staked_total),0)::text as total from market_options
       where market_id = '${env.marketId}'`,
    );
    expect(Number(sum!.total)).toBe(230);
    // A que travou por último viu o total já com a stake da outra: a soma das
    // duas odds travadas tem que bater com uma execução serial (as duas opções
    // são simétricas, então a ordem não muda o par de odds).
    const odds = await queryTestDb<{ locked_odd: string }>(
      `select locked_odd from bets where market_id = '${env.marketId}' order by locked_odd`,
    );
    expect(odds).toHaveLength(2);
    // Serial: 1ª aposta vê mercado 130/op 110 → ~1,18x (com bônus +30%); 2ª vê
    // 230/op 110 → maior. Sem o lock de mercado as duas sairiam do total 30 e
    // dariam odds iguais e muito maiores. Aqui exigimos que sejam diferentes.
    expect(odds[0]!.locked_odd).not.toBe(odds[1]!.locked_odd);
  });
});

describe("placeBet on the final", () => {
  it("should refuse a finalist betting on the final", async () => {
    const [fam] = await queryTestDb<{ id: string }>(`insert into families (name) values ('F') returning id`);
    const [ev] = await queryTestDb<{ id: string }>(
      `insert into events (family_id, name, code, phase) values ('${fam!.id}', 'ev', '${newCode()}', 'final_betting') returning id`,
    );
    const [battle] = await queryTestDb<{ id: string }>(
      `insert into games (event_id, type) values ('${ev!.id}', 'battle') returning id`,
    );
    await queryTestDb(
      `insert into bet_windows (game_id, stage, opens_at, closes_at)
       values ('${battle!.id}', 'final', to_timestamp((${NOW} - 30000) / 1000.0), to_timestamp((${NOW} + 300000) / 1000.0))`,
    );
    const [market] = await queryTestDb<{ id: string }>(
      `insert into markets (game_id, stage, kind) values ('${battle!.id}', 'final', 'duel') returning id`,
    );
    // Finalista = cozinheiro de um prato rank 1/2.
    const [m] = await queryTestDb<{ id: string }>(
      `insert into members (family_id, name) values ('${fam!.id}', 'Fin') returning id`,
    );
    const [cook] = await queryTestDb<{ id: string }>(
      `insert into participants (event_id, member_id, role, cook_status) values ('${ev!.id}', '${m!.id}', 'cook', 'active') returning id`,
    );
    await queryTestDb(`insert into wallets (participant_id, event_id, balance) values ('${cook!.id}', '${ev!.id}', 500)`);
    const [dish] = await queryTestDb<{ id: string }>(
      `insert into dishes (game_id, checkin) values ('${battle!.id}', 'confirmed') returning id`,
    );
    const [dessert] = await queryTestDb<{ id: string }>(
      `insert into desserts (game_id, name, status) values ('${battle!.id}', 'D', 'drawn') returning id`,
    );
    const [ing] = await queryTestDb<{ id: string }>(
      `insert into ingredients (game_id, name, status) values ('${battle!.id}', 'I', 'drawn') returning id`,
    );
    await queryTestDb(
      `insert into dish_secrets (dish_id, cook_id, dessert_id, ingredient_id) values ('${dish!.id}', '${cook!.id}', '${dessert!.id}', '${ing!.id}')`,
    );
    await queryTestDb(`insert into results (game_id, dish_id, stage, rank) values ('${battle!.id}', '${dish!.id}', 'qualif', 1)`);
    const [opt] = await queryTestDb<{ id: string }>(
      `insert into market_options (market_id, dish_id, staked_total) values ('${market!.id}', '${dish!.id}', 10) returning id`,
    );
    const authUid = randomUUID();
    await queryTestDb(
      `insert into devices (auth_uid, event_id, participant_id, kind) values ('${authUid}', '${ev!.id}', '${cook!.id}', 'participant')`,
    );
    const result = await placeBet({
      authUid,
      optionId: opt!.id,
      stake: 50,
      expectedOddBp: 11_000,
      idempotencyKey: randomUUID(),
      nowMs: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("finalist_cannot_bet_final");
  });
});
