import { describe, expect, it } from "vitest";

import { roleToggle } from "../../lib/ui/role-toggle-view";

describe("roleToggle", () => {
  it("should offer 'Vou cozinhar' to a guest in setup", () => {
    const t = roleToggle({ phase: "setup", role: "guest", paid: false });
    expect(t).toMatchObject({ show: true, target: "cook", label: "Vou cozinhar", blockedNote: null });
  });

  it("should offer 'Só como e voto' to an unpaid cook in setup", () => {
    const t = roleToggle({ phase: "setup", role: "cook", paid: false });
    expect(t).toMatchObject({ show: true, target: "guest", label: "Só como e voto", blockedNote: null });
  });

  it("should hide the toggle outside setup", () => {
    expect(roleToggle({ phase: "draw_open", role: "guest", paid: false }).show).toBe(false);
  });

  it("should hide the toggle for the admin", () => {
    expect(roleToggle({ phase: "setup", role: "admin", paid: false }).show).toBe(false);
  });

  it("should block the toggle and explain when the cook already paid", () => {
    const t = roleToggle({ phase: "setup", role: "cook", paid: true });
    expect(t.show).toBe(false);
    expect(t.blockedNote).toContain("fale com o organizador");
  });
});
