import { describe, expect, it } from "vitest";

import { copyButtonLabel } from "../../app/e/[code]/pix/copy-button-label";

describe("copyButtonLabel", () => {
  it("should show the idle label before anything is copied", () => {
    expect(copyButtonLabel(false)).toBe("Copiar código Pix");
  });

  it("should swap to the copied label right after copying", () => {
    expect(copyButtonLabel(true)).toBe("Código copiado");
  });
});
