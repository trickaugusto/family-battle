import "server-only";

import { sql } from "drizzle-orm";

import { validateBet, needsReconfirm, type BetError } from "../../game/bet-rules";
import { activeBoostOn, type PlannedBoost } from "../../game/boosts";
import { parseGameConfig } from "../../game/config";
import { driftAt } from "../../game/drift";
import { baseOddBp, bpToNumeric, quoteOdd } from "../../game/odds";
import type { Role, Stage } from "../../game/types";
import { withTx, type Tx } from "../db";
import { withIdempotency } from "../idempotency";
import { applyCoins } from "../ledger";

export type PlaceBetResult =
  | { ok: true; betId: string; oddBp: number; payout: number }
  | { ok: false; reason: "reconfirm"; oddBp: number }
  | { ok: false; reason: "forbidden" | "option_not_found" | BetError };

export interface PlaceBetInput {
  authUid: string;
  optionId: string;
  stake: number;
  expectedOddBp: number;
  idempotencyKey: string;
  nowMs: number;
}

type Bound = {
  participant_id: string;
  role: Role;
  phase: string;
  battle_id: string;
  config: unknown;
};

type OptionCtx = {
  marketId: string;
  stage: Stage;
  slots: number;
  opensAtMs: number;
  closesAtMs: number;
  /** Semente escondida da janela; alimenta a oscilação (D19). */
  seed: number | null;
};

async function resolve(tx: Tx, authUid: string): Promise<Bound | null> {
  const rows = await tx.execute<Bound>(sql`
    select p.id as participant_id, p.role, e.phase, e.config,
           (select g.id from games g where g.event_id = e.id and g.type = 'battle') as battle_id
    from devices d
    join participants p on p.id = d.participant_id
    join events e on e.id = p.event_id
    where d.auth_uid = ${authUid}
    for update of p
  `);
  return rows[0] ?? null;
}

/**
 * Mercado, janela e slots da opção. Trava a linha do MERCADO (`for update of m`),
 * não a da opção: assim todas as apostas do mesmo mercado se serializam, e o
 * total do mercado lido logo depois nunca sai de um snapshot velho — mesmo que
 * duas pessoas apostem em opções diferentes ao mesmo tempo.
 */
async function lockOption(tx: Tx, optionId: string, battleId: string): Promise<OptionCtx | null> {
  const rows = await tx.execute<{
    market_id: string;
    stage: Stage;
    slots: number;
    opens_ms: string;
    closes_ms: string;
    seed: string | null;
  }>(sql`
    select m.id as market_id, m.stage, m.slots,
           (extract(epoch from w.opens_at) * 1000)::bigint as opens_ms,
           (extract(epoch from w.closes_at) * 1000)::bigint as closes_ms,
           w.boost_seed::text as seed
    from market_options mo
    join markets m on m.id = mo.market_id
    join bet_windows w on w.game_id = m.game_id and w.stage = m.stage
    where mo.id = ${optionId} and m.game_id = ${battleId}
    for update of m
  `);
  const r = rows[0];
  if (!r) return null;
  return {
    marketId: r.market_id,
    stage: r.stage,
    slots: r.slots,
    opensAtMs: Number(r.opens_ms),
    closesAtMs: Number(r.closes_ms),
    seed: r.seed === null ? null : Number(r.seed),
  };
}

/** Participante é cozinheiro de um prato finalista (rank 1/2)? Importa só na final. */
async function isFinalist(tx: Tx, battleId: string, participantId: string): Promise<boolean> {
  const rows = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from results r
    join dish_secrets ds on ds.dish_id = r.dish_id
    where r.game_id = ${battleId} and r.stage = 'qualif' and r.rank in (1, 2)
      and ds.cook_id = ${participantId}
  `);
  return (rows[0]?.n ?? 0) > 0;
}

async function marketTotals(tx: Tx, marketId: string, optionId: string): Promise<{ market: number; option: number }> {
  const rows = await tx.execute<{ id: string; staked_total: number }>(sql`
    select id, staked_total from market_options where market_id = ${marketId}
  `);
  const market = rows.reduce((sum, r) => sum + r.staked_total, 0);
  const option = rows.find((r) => r.id === optionId)?.staked_total ?? 0;
  return { market, option };
}

async function activeBoosts(tx: Tx, marketId: string): Promise<PlannedBoost[]> {
  const rows = await tx.execute<{ market_id: string; option_id: string; starts_ms: string; ends_ms: string }>(sql`
    select market_id, option_id,
           (extract(epoch from starts_at) * 1000)::bigint as starts_ms,
           (extract(epoch from ends_at) * 1000)::bigint as ends_ms
    from boosts where market_id = ${marketId}
  `);
  return rows.map((r) => ({
    marketId: r.market_id,
    optionId: r.option_id,
    startsAtMs: Number(r.starts_ms),
    endsAtMs: Number(r.ends_ms),
  }));
}

/**
 * Grava uma aposta: valida (fase, janela, papel, finalista, limites, saldo,
 * dup), trava mercado e carteira, recalcula a odd (`quoteOdd`) e, se ela caiu
 * em relação à que o bilhete mostrava (`needsReconfirm`), devolve a nova sem
 * gravar. Senão insere o bilhete (`locked_odd`), atualiza os totais e debita a
 * `stake` (`bet_stake`). Idempotente por `idempotencyKey`.
 */
export function placeBet(input: PlaceBetInput): Promise<PlaceBetResult> {
  return withTx(async (tx): Promise<PlaceBetResult> => {
    const bound = await resolve(tx, input.authUid);
    if (!bound) return { ok: false, reason: "forbidden" };

    return withIdempotency(tx, input.idempotencyKey, bound.participant_id, async (): Promise<PlaceBetResult> => {
      const opt = await lockOption(tx, input.optionId, bound.battle_id);
      if (!opt) return { ok: false, reason: "option_not_found" };

      const walletRows = await tx.execute<{ balance: number }>(sql`
        select balance from wallets where participant_id = ${bound.participant_id} for update
      `);
      const balance = walletRows[0]?.balance ?? 0;

      const already = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from bets
        where market_id = ${opt.marketId} and participant_id = ${bound.participant_id}
      `);
      const config = parseGameConfig(bound.config ?? {});
      const finalist = opt.stage === "final" ? await isFinalist(tx, bound.battle_id, bound.participant_id) : false;

      const error = validateBet({
        role: bound.role,
        isFinalist: finalist,
        stage: opt.stage,
        stake: input.stake,
        balance,
        alreadyBet: (already[0]?.n ?? 0) > 0,
        nowMs: input.nowMs,
        opensAtMs: opt.opensAtMs,
        closesAtMs: opt.closesAtMs,
        config,
      });
      if (error) return { ok: false, reason: error };

      const totals = await marketTotals(tx, opt.marketId, input.optionId);
      const boosts = await activeBoosts(tx, opt.marketId);
      const boosted = activeBoostOn(boosts, input.optionId, input.nowMs);
      const quote = quoteOdd({
        marketTotal: totals.market,
        optionTotal: totals.option,
        slots: opt.slots,
        stake: input.stake,
        elapsedMs: input.nowMs - opt.opensAtMs,
        boosted,
        stage: opt.stage,
        // Mesma oscilação que `readOdds` mostrou neste instante.
        driftPct:
          opt.seed === null
            ? 0
            : driftAt(
                opt.seed,
                input.optionId,
                input.nowMs - opt.opensAtMs,
                baseOddBp({ marketTotal: totals.market, optionTotal: totals.option, slots: opt.slots }),
              ).pct,
      });

      if (needsReconfirm(quote.oddBp, input.expectedOddBp)) {
        return { ok: false, reason: "reconfirm", oddBp: quote.oddBp };
      }

      const inserted = await tx.execute<{ id: string }>(sql`
        insert into bets (market_id, option_id, participant_id, stake, locked_odd, bonus_pct, boosted, idempotency_key)
        values (${opt.marketId}, ${input.optionId}, ${bound.participant_id}, ${input.stake},
                ${bpToNumeric(quote.oddBp)}, ${quote.bonusPct}, ${quote.boosted}, ${input.idempotencyKey})
        returning id
      `);
      await tx.execute(sql`
        update market_options set staked_total = staked_total + ${input.stake}, real_staked = real_staked + ${input.stake}
        where id = ${input.optionId}
      `);
      await applyCoins(tx, {
        participantId: bound.participant_id,
        amount: -input.stake,
        reason: "bet_stake",
        refType: "bet",
        refId: inserted[0]!.id,
      });

      const payout = Math.floor((input.stake * quote.oddBp) / 10_000);
      return { ok: true, betId: inserted[0]!.id, oddBp: quote.oddBp, payout };
    });
  });
}
