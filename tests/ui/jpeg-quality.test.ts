import { describe, expect, it } from "vitest";

import { jpegQualityFor } from "../../lib/ui/jpeg-quality";

describe("jpegQualityFor", () => {
  it("should export a logo at a higher quality so a sponsor mark stays crisp", () => {
    expect(jpegQualityFor("sponsor-logo")).toBe(0.92);
  });

  it("should export a gift photo at the regular photo quality", () => {
    expect(jpegQualityFor("gift")).toBe(0.82);
  });

  it("should export a dish photo at the regular photo quality", () => {
    expect(jpegQualityFor("dish")).toBe(0.82);
  });
});
