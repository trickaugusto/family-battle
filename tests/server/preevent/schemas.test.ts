import { describe, expect, it } from "vitest";

import {
  advanceSchema,
  registerSchema,
  setPaidSchema,
} from "../../../lib/server/preevent/schemas";

describe("registerSchema", () => {
  it("should accept a valid signup", () => {
    const parsed = registerSchema.parse({
      code: "ntau",
      name: "Tia Lu",
      choice: "cook",
      idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
    });
    expect(parsed.code).toBe("NTAU");
    expect(parsed.choice).toBe("cook");
  });

  it("should reject a name longer than 40 chars", () => {
    expect(() =>
      registerSchema.parse({
        code: "NTAU",
        name: "a".repeat(41),
        choice: "guest",
        idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
      }),
    ).toThrow();
  });

  it("should require a valid choice", () => {
    expect(() =>
      registerSchema.parse({
        code: "NTAU",
        name: "Lu",
        choice: "chef",
        idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
      }),
    ).toThrow();
  });
});

describe("setPaidSchema", () => {
  it("should reject a non-uuid participant id", () => {
    expect(() => setPaidSchema.parse({ participantId: "nope", paid: true })).toThrow();
  });
});

describe("advanceSchema", () => {
  it("should accept the day phases the panel can advance to", () => {
    expect(advanceSchema.parse({ to: "draw_open", confirm: true }).to).toBe("draw_open");
    expect(advanceSchema.parse({ to: "checkin", confirm: false }).to).toBe("checkin");
    expect(advanceSchema.parse({ to: "grand_reveal", confirm: true }).to).toBe("grand_reveal");
    expect(advanceSchema.parse({ to: "auction", confirm: true }).to).toBe("auction");
    expect(advanceSchema.parse({ to: "closed", confirm: true }).to).toBe("closed");
  });

  it("should reject setup, which the panel never advances to", () => {
    expect(() => advanceSchema.parse({ to: "setup", confirm: true })).toThrow();
    expect(() => advanceSchema.parse({ to: "bogus", confirm: true })).toThrow();
  });
});
