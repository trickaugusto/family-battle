import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";

import { driftAt } from "../../game/drift";
import { baseOddBp } from "../../game/odds";
import { db } from "../db";

import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

export interface OddsOption {
  optionId: string;
  dishId: string | null;
  dishNumber: number | null;
  key: string | null;
  stakedTotal: number;
  realStaked: number;
  boosted: boolean;
  /** Oscilação do intervalo atual (D19), inteiro em [−10, 10]. 0 fora da janela. */
  driftPct: number;
}

export interface OddsMarket {
  marketId: string;
  kind: string;
  stage: string;
  slots: number;
  options: OddsOption[];
}

export interface OddsWindow {
  stage: string;
  opensAtMs: number;
  closesAtMs: number;
  /** Quando (epoch ms) a oscilação muda de novo; null fora da janela. */
  driftChangesAtMs: number | null;
}

export interface OddsRead {
  phase: string;
  markets: OddsMarket[];
  window: OddsWindow | null;
  serverNowMs: number;
}

/**
 * Oscilação das odds (D19) no instante `nowMs`, só com a janela aberta. A
 * semente (`boost_seed`) é escondida do cliente, então vem pela conexão de
 * service — e só sai daqui a oscilação **do intervalo atual**, nunca a semente
 * nem os próximos valores.
 */
async function driftClock(
  gameId: string,
  stage: string,
  opensAtMs: number,
  closesAtMs: number,
  nowMs: number,
): Promise<{ pctOf: (optionId: string, baseBp: number) => number; changesAtMs: number } | null> {
  if (nowMs < opensAtMs || nowMs >= closesAtMs) return null;
  const rows = await db.execute<{ seed: string | null }>(sql`
    select boost_seed::text as seed from bet_windows where game_id = ${gameId} and stage = ${stage}
  `);
  const seed = rows[0]?.seed;
  if (seed === null || seed === undefined) return null;
  const elapsed = nowMs - opensAtMs;
  const s = Number(seed);
  return {
    pctOf: (optionId, baseBp) => driftAt(s, optionId, elapsed, baseBp).pct,
    changesAtMs: Math.min(opensAtMs + driftAt(s, "", elapsed).changesAtMs, closesAtMs),
  };
}

/** Total do mercado (soma do pote de todas as opções dele). */
function sumStaked(options: readonly { staked_total: number }[]): number {
  return options.reduce((sum, o) => sum + o.staked_total, 0);
}

/**
 * Odds ao vivo: mercados, opções (com total e turbinada ativa agora) e a
 * janela da fase atual, mais `serverNowMs` pros cronômetros do cliente. Tudo
 * por RLS (markets/options/bet_windows/boosts são públicos). O cliente recalcula
 * a odd exibida com a mesma fórmula pura de `lib/game/odds`.
 */
export async function readOdds(client: SupabaseClient, code: string): Promise<OddsRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await battleId(client, ev.id);
  if (!gameId) return null;

  // Só os mercados do stage da fase atual: depois que a final abre, os
  // mercados liquidados da classificatória não devem aparecer na tela.
  const stage = ev.phase.startsWith("final") ? "final" : "qualif";
  const markets = unwrap<{ id: string; kind: string; stage: string; slots: number }[]>(
    await client.from("markets").select("id, kind, stage, slots").eq("game_id", gameId).eq("stage", stage),
    "markets",
  );
  const marketIds = (markets ?? []).map((m) => m.id);

  const options = marketIds.length
    ? unwrap<OptionRow[]>(
        await client
          .from("market_options")
          .select("id, market_id, dish_id, key, staked_total, real_staked")
          .in("market_id", marketIds),
        "market_options",
      )
    : [];
  const dishIds = [...new Set((options ?? []).map((o) => o.dish_id).filter((id): id is string => id !== null))];
  const dishNums = dishIds.length
    ? unwrap<{ id: string; tasting_number: number | null }[]>(
        await client.from("dishes").select("id, tasting_number").in("id", dishIds),
        "dishes",
      )
    : [];
  const numberByDish = new Map((dishNums ?? []).map((d) => [d.id, d.tasting_number]));
  const boosts = marketIds.length
    ? unwrap<BoostRow[]>(
        await client.from("boosts").select("option_id, starts_at, ends_at").in("market_id", marketIds),
        "boosts",
      )
    : [];
  const nowMs = Date.now();
  const activeOptionIds = new Set(
    (boosts ?? [])
      .filter((b) => Date.parse(b.starts_at) <= nowMs && nowMs < Date.parse(b.ends_at))
      .map((b) => b.option_id),
  );

  const windows = unwrap<WindowRow[]>(
    await client.from("bet_windows").select("stage, opens_at, closes_at").eq("game_id", gameId),
    "bet_windows",
  );
  const win = (windows ?? []).find((w) => w.stage === stage) ?? null;
  const drift = win ? await driftClock(gameId, stage, Date.parse(win.opens_at), Date.parse(win.closes_at), nowMs) : null;

  const marketList: OddsMarket[] = (markets ?? []).map((m) => ({
    marketId: m.id,
    kind: m.kind,
    stage: m.stage,
    slots: m.slots,
    options: (options ?? [])
      .filter((o) => o.market_id === m.id)
      .map((o, _i, mine) => ({
        optionId: o.id,
        dishId: o.dish_id,
        dishNumber: o.dish_id ? (numberByDish.get(o.dish_id) ?? null) : null,
        key: o.key,
        stakedTotal: o.staked_total,
        realStaked: o.real_staked,
        boosted: activeOptionIds.has(o.id),
        driftPct: drift
          ? drift.pctOf(o.id, baseOddBp({ marketTotal: sumStaked(mine), optionTotal: o.staked_total, slots: m.slots }))
          : 0,
      })),
  }));

  return {
    phase: ev.phase,
    markets: marketList,
    window: win
      ? {
          stage: win.stage,
          opensAtMs: Date.parse(win.opens_at),
          closesAtMs: Date.parse(win.closes_at),
          driftChangesAtMs: drift?.changesAtMs ?? null,
        }
      : null,
    serverNowMs: nowMs,
  };
}

type OptionRow = {
  id: string;
  market_id: string;
  dish_id: string | null;
  key: string | null;
  staked_total: number;
  real_staked: number;
};
type BoostRow = { option_id: string; starts_at: string; ends_at: string };
type WindowRow = { stage: string; opens_at: string; closes_at: string };
