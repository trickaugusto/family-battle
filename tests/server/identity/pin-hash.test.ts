import { describe, expect, it } from "vitest";

import { hashPin, verifyPin } from "../../../lib/server/identity/pin-hash";

describe("hashPin / verifyPin", () => {
  it("should verify the right PIN and reject a wrong one", async () => {
    const stored = await hashPin("1234");
    expect(await verifyPin("1234", stored)).toBe(true);
    expect(await verifyPin("1235", stored)).toBe(false);
  });

  it("should produce the documented scrypt format with a random salt", async () => {
    const a = await hashPin("1234");
    const b = await hashPin("1234");
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(a).not.toBe(b); // sal aleatório
    expect(await verifyPin("1234", a)).toBe(true);
    expect(await verifyPin("1234", b)).toBe(true);
  });
});
