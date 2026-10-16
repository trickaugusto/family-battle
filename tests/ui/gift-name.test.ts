import { describe, expect, it } from "vitest";

import { NAME_AUTOSAVE_MS, nameStatusText, nameToSave } from "../../lib/ui/gift-name";

describe("nameToSave", () => {
  it("should wait 800ms after the last key before saving", () => {
    expect(NAME_AUTOSAVE_MS).toBe(800);
  });

  it("should save a trimmed new name", () => {
    expect(nameToSave("  Meias   de rena ", null, false)).toBe("Meias de rena");
    expect(nameToSave("Bule", "Caneca", false)).toBe("Bule");
  });

  it("should not save an empty or blank name", () => {
    expect(nameToSave("", null, false)).toBeNull();
    expect(nameToSave("   ", "Caneca", false)).toBeNull();
  });

  it("should not save a name equal to the saved one", () => {
    expect(nameToSave(" Caneca  ", "Caneca", false)).toBeNull();
  });

  it("should not save while the gift is listed", () => {
    expect(nameToSave("Bule", "Caneca", true)).toBeNull();
  });
});

describe("nameStatusText", () => {
  it("should say nothing while idle", () => {
    expect(nameStatusText("idle")).toBeNull();
  });

  it("should tell saving, saved and error apart", () => {
    expect(nameStatusText("saving")).toBe("Salvando…");
    expect(nameStatusText("saved")).toBe("Salvo ✓");
    expect(nameStatusText("error")).toBe("Não deu pra salvar. Tente de novo.");
  });
});
