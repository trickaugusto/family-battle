import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { parseGameConfig } from "../../../lib/game/config";
import { newCode, queryTestDb, resetDb, testSql } from "../../db/helpers";
import { createEvent } from "../../../lib/server/events/create-event";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testSql.end();
});

describe("createEvent", () => {
  it("should create an event with battle and auction games and an admin without pin", async () => {
    const code = newCode();
    const result = await createEvent({
      familyName: "Família Oliveira",
      eventName: "Natal 2026",
      code,
      adminName: "Patrick",
    });
    expect(result.code).toBe(code);

    const games = await queryTestDb<{ type: string }>(
      `select type from games where event_id = '${result.eventId}'`,
    );
    expect(games.map((g) => g.type).sort()).toEqual(["auction", "battle"]);

    const admin = await queryTestDb<{ id: string; pin_hash: string | null }>(
      `select id, pin_hash from participants where event_id = '${result.eventId}' and role = 'admin'`,
    );
    expect(admin).toHaveLength(1);
    expect(admin[0]!.pin_hash).toBeNull();

    const wallet = await queryTestDb<{ balance: number }>(
      `select balance from wallets where participant_id = '${admin[0]!.id}'`,
    );
    expect(wallet[0]!.balance).toBe(0);
  });

  it("should store a config that parseGameConfig accepts", async () => {
    const code = newCode();
    const result = await createEvent({
      familyName: "F",
      eventName: "E",
      code,
      adminName: "Admin",
    });
    const rows = await queryTestDb<{ config: unknown }>(
      `select config from events where id = '${result.eventId}'`,
    );
    const c = parseGameConfig(rows[0]!.config);
    expect(c.coins.start).toBe(100);
    expect(c.enabledMarkets).toHaveLength(6);
  });

  it("should reject a duplicate event code", async () => {
    const code = newCode();
    await createEvent({ familyName: "F", eventName: "E", code, adminName: "A" });
    await expect(
      createEvent({ familyName: "F2", eventName: "E2", code, adminName: "A2" }),
    ).rejects.toThrow();
  });

  it("should reject an invalid code", async () => {
    await expect(
      createEvent({ familyName: "F", eventName: "E", code: "nta", adminName: "A" }),
    ).rejects.toThrow();
  });
});
