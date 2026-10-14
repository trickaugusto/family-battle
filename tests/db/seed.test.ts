import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseGameConfig } from "../../lib/game/config";
import { applySeed, queryTestDb, testSql } from "./helpers";

/**
 * Verifica o seed do evento Natal 2026 (supabase/seed.sql). Aplica o seed
 * numa base limpa no beforeAll, para não depender da ordem dos arquivos de
 * teste (outros arquivos truncam as tabelas no beforeEach).
 */

beforeAll(async () => {
  await applySeed();
});

afterAll(async () => {
  await testSql.end();
});

describe("Natal 2026 seed", () => {
  it("should create the event in setup phase with a valid code", async () => {
    const rows = await queryTestDb<{ code: string; phase: string }>(
      "select code, phase from events where name = 'Natal 2026'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.phase).toBe("setup");
    expect(rows[0]!.code).toMatch(/^[A-HJKMNP-Z]{4}$/);
  });

  it("should create the battle and auction games", async () => {
    const rows = await queryTestDb<{ type: string }>(
      `select type from games
       where event_id = (select id from events where name = 'Natal 2026')`,
    );
    expect(rows.map((r) => r.type).sort()).toEqual(["auction", "battle"]);
  });

  it("should create exactly one admin participant with a zeroed wallet and no pin", async () => {
    const admins = await queryTestDb<{ id: string; pin_hash: string | null }>(
      `select p.id, p.pin_hash from participants p
       join events e on e.id = p.event_id
       where e.name = 'Natal 2026' and p.role = 'admin'`,
    );
    expect(admins).toHaveLength(1);
    expect(admins[0]!.pin_hash).toBeNull();

    const wallet = await queryTestDb<{ balance: number }>(
      `select balance from wallets where participant_id = '${admins[0]!.id}'`,
    );
    expect(wallet[0]!.balance).toBe(0);
  });

  it("should carry the coin values in the event config", async () => {
    const rows = await queryTestDb<{ config: Record<string, unknown> }>(
      "select config from events where name = 'Natal 2026'",
    );
    const config = rows[0]!.config;
    expect(config).toMatchObject({ coins: { start: 100, vote: 20 } });
  });

  it("should store a config that parseGameConfig accepts without falling back to defaults", async () => {
    const rows = await queryTestDb<{ config: unknown }>(
      "select config from events where name = 'Natal 2026'",
    );
    const c = parseGameConfig(rows[0]!.config);
    expect(c.coins.ingredientHit).toBe(10);
    expect(c.coins.auctionBonus).toBe(100);
    expect(c.bets.minStake).toBe(10);
    expect(c.bets.maxStake).toBe(100);
    expect(c.windows.qualifMs).toBe(600_000);
    expect(c.windows.finalMs).toBe(300_000);
    expect(c.enabledMarkets).toHaveLength(6);
  });
});
