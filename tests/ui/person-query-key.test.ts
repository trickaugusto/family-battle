import { describe, expect, it } from "vitest";

import { personKey } from "../../lib/ui/person-query-key";

describe("personKey", () => {
  it("should build a key that ends with the identity so each person is a separate cache bucket", () => {
    const key = personKey("tasting", "NTAU", "participant-a");
    expect(key[key.length - 1]).toBe("participant-a");
  });

  it("should keep the base name and code as the stable prefix the Realtime channel invalidates by", () => {
    const key = personKey("tasting", "NTAU", "participant-a");
    expect([key[0], key[1]]).toEqual(["tasting", "NTAU"]);
  });

  it("should produce different keys for different identities on the same event and base", () => {
    const a = personKey("wallet", "NTAU", "participant-a");
    const b = personKey("wallet", "NTAU", "participant-b");
    expect(a).not.toEqual(b);
  });
});
