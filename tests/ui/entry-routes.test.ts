import { describe, expect, it } from "vitest";

import { afterEnterPath, isWelcome } from "../../lib/ui/entry-routes";

describe("afterEnterPath", () => {
  it("should send someone who just created a PIN to the welcome screen", () => {
    expect(afterEnterPath("NTAU", true)).toBe("/e/NTAU?bem-vindo=1");
  });

  it("should send a returning person straight to the home", () => {
    expect(afterEnterPath("NTAU", false)).toBe("/e/NTAU");
  });
});

describe("isWelcome", () => {
  it("should detect the welcome flag in the search params", () => {
    expect(isWelcome({ "bem-vindo": "1" })).toBe(true);
  });

  it("should ignore missing or other values", () => {
    expect(isWelcome({})).toBe(false);
    expect(isWelcome({ "bem-vindo": "0" })).toBe(false);
    expect(isWelcome({ "bem-vindo": ["1", "1"] })).toBe(false);
  });
});
