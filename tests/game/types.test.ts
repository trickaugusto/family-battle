import { describe, expect, expectTypeOf, it } from "vitest";

import { eventPhase, type ledgerReason, type marketKind } from "../../lib/db/schema/enums";
import { PHASES, type LedgerReason, type MarketKind } from "../../lib/game/types";

describe("game types", () => {
  it("should list phases in the same order as the SQL enum", () => {
    expect([...PHASES]).toEqual(eventPhase.enumValues);
  });

  it("should mirror the ledger and market enums", () => {
    expectTypeOf<LedgerReason>().toEqualTypeOf<(typeof ledgerReason.enumValues)[number]>();
    expectTypeOf<MarketKind>().toEqualTypeOf<(typeof marketKind.enumValues)[number]>();
  });
});
