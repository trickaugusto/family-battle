import { describe, expect, it } from "vitest";

import { walletPillView } from "../../lib/ui/wallet-pill-view";

describe("walletPillView", () => {
  it("should show the balance and name the wallet for screen readers", () => {
    expect(walletPillView(120)).toEqual({ value: "120", ariaLabel: "Abrir carteira · saldo 120 moedas" });
  });

  it("should show a dash while the balance is loading", () => {
    expect(walletPillView(null)).toEqual({ value: "—", ariaLabel: "Abrir carteira" });
  });
});
