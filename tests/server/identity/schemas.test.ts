import { describe, expect, it } from "vitest";

import { codeSchema, enterSchema } from "../../../lib/server/identity/schemas";

const UUID = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

describe("enterSchema", () => {
  it("should reject a non-uuid participantId", () => {
    const r = enterSchema.safeParse({ code: "NTAU", participantId: "nope", pin: "1234" });
    expect(r.success).toBe(false);
  });

  it("should reject a PIN outside 4 to 6 digits", () => {
    expect(enterSchema.safeParse({ code: "NTAU", participantId: UUID, pin: "123" }).success).toBe(
      false,
    );
    expect(
      enterSchema.safeParse({ code: "NTAU", participantId: UUID, pin: "1234567" }).success,
    ).toBe(false);
    expect(enterSchema.safeParse({ code: "NTAU", participantId: UUID, pin: "12a4" }).success).toBe(
      false,
    );
  });

  it("should accept a valid 4-digit entry and normalize the code", () => {
    const r = enterSchema.safeParse({ code: " ntau", participantId: UUID, pin: "1234" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.code).toBe("NTAU");
  });
});

describe("codeSchema", () => {
  it("should normalize the code inside the schema", () => {
    const r = codeSchema.safeParse({ code: " ntau " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.code).toBe("NTAU");
  });

  it("should reject an invalid code", () => {
    expect(codeSchema.safeParse({ code: "NTAO" }).success).toBe(false);
  });
});
