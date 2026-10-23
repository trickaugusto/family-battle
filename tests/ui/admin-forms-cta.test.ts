import { describe, expect, it } from "vitest";

import {
  addPoolItemButton,
  removeConfirmButton,
  renameSaveButton,
  shouldPersistRename,
} from "../../lib/ui/admin-forms-cta";

describe("addPoolItemButton", () => {
  it("should invite to add and stay enabled when the name is filled", () => {
    const s = addPoolItemButton({ pending: false, hasName: true });
    expect(s.label).toBe("Adicionar");
    expect(s.busy).toBe(false);
    expect(s.disabled).toBe(false);
  });

  it("should disable the button when the name is empty", () => {
    const s = addPoolItemButton({ pending: false, hasName: false });
    expect(s.disabled).toBe(true);
    expect(s.busy).toBe(false);
  });

  it("should show the busy label and disable while adding", () => {
    const s = addPoolItemButton({ pending: true, hasName: true });
    expect(s.label).toBe("Adicionando…");
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });
});

describe("removeConfirmButton", () => {
  it("should label the first tap as remove", () => {
    const s = removeConfirmButton({ pending: false, confirming: false });
    expect(s.label).toBe("Remover");
    expect(s.disabled).toBe(false);
  });

  it("should ask for confirmation on the second state", () => {
    const s = removeConfirmButton({ pending: false, confirming: true });
    expect(s.label).toBe("Confirmar remoção");
  });

  it("should be busy and disabled while removing", () => {
    const s = removeConfirmButton({ pending: true, confirming: true });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });
});

describe("renameSaveButton", () => {
  it("should label the save action and stay enabled when idle", () => {
    const s = renameSaveButton({ pending: false });
    expect(s.label).toBe("Salvar");
    expect(s.disabled).toBe(false);
  });

  it("should be busy and disabled while saving", () => {
    const s = renameSaveButton({ pending: true });
    expect(s.label).toBe("Salvando…");
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });
});

describe("shouldPersistRename", () => {
  it("should persist a trimmed name that differs from the current one", () => {
    expect(shouldPersistRename("  Tia Lu  ", "Vovó")).toBe(true);
  });

  it("should skip when the trimmed name is empty", () => {
    expect(shouldPersistRename("   ", "Vovó")).toBe(false);
  });

  it("should skip when the name did not change after trimming", () => {
    expect(shouldPersistRename("  Vovó  ", "Vovó")).toBe(false);
  });
});
