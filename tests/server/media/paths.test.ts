import { describe, expect, it } from "vitest";

import { mediaPath, parseMediaPath } from "../../../lib/server/media/paths";

const EVENT = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";

/**
 * O caminho no bucket carrega o escopo: `<evento>/<tipo>/<id>.jpg`. É assim
 * que uma URL assinada nunca atravessa evento, e que apagar um evento um dia
 * vira apagar um prefixo.
 */
describe("mediaPath", () => {
  it("should scope the path by event and kind", () => {
    expect(mediaPath(EVENT, "sponsor-logo", ID)).toBe(`${EVENT}/sponsor-logo/${ID}.jpg`);
    expect(mediaPath(EVENT, "gift", ID)).toBe(`${EVENT}/gift/${ID}.jpg`);
    expect(mediaPath(EVENT, "dish", ID)).toBe(`${EVENT}/dish/${ID}.jpg`);
  });

  it("should round-trip through parseMediaPath", () => {
    const path = mediaPath(EVENT, "gift", ID);
    expect(parseMediaPath(path)).toEqual({ eventId: EVENT, kind: "gift", id: ID });
  });

  it("should refuse a path that is not ours", () => {
    expect(parseMediaPath("../../etc/passwd")).toBeNull();
    expect(parseMediaPath(`${EVENT}/gift/${ID}.png`)).toBeNull();
    expect(parseMediaPath(`${EVENT}/unknown/${ID}.jpg`)).toBeNull();
    expect(parseMediaPath("")).toBeNull();
  });
});
