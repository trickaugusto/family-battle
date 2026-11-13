import { describe, expect, it } from "vitest";

import { adminShortcut } from "../../lib/ui/admin-shortcut";

describe("adminShortcut", () => {
  it("should show the panel link to an admin outside the panel", () => {
    expect(adminShortcut({ isAdmin: true, pathname: "/e/NTAU/home", code: "NTAU" })).toEqual({
      href: "/e/NTAU/admin",
    });
  });

  it("should hide it from a non-admin", () => {
    expect(adminShortcut({ isAdmin: false, pathname: "/e/NTAU/home", code: "NTAU" })).toBeNull();
  });

  it("should hide it while the admin status is unknown", () => {
    expect(adminShortcut({ isAdmin: undefined, pathname: "/e/NTAU/home", code: "NTAU" })).toBeNull();
  });

  it("should hide it inside the admin panel and its sub pages", () => {
    expect(adminShortcut({ isAdmin: true, pathname: "/e/NTAU/admin", code: "NTAU" })).toBeNull();
    expect(adminShortcut({ isAdmin: true, pathname: "/e/NTAU/admin/cadastros", code: "NTAU" })).toBeNull();
  });

  it("should not confuse a route that only starts with admin", () => {
    expect(adminShortcut({ isAdmin: true, pathname: "/e/NTAU/administracao", code: "NTAU" })).not.toBeNull();
  });
});
