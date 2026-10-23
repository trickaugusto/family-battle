import { describe, expect, it } from "vitest";

import { apostasCtaLabel, apostasCtaState } from "../../app/e/[code]/apostas/apostas-cta";

describe("apostasCtaLabel", () => {
  it("should ask the person to pick an option when none is selected", () => {
    expect(apostasCtaLabel({ selectedOption: null, insufficient: false, slipOddBp: null, stake: 10 })).toBe(
      "Toque numa opção",
    );
  });

  it("should warn about insufficient balance when the stake is not covered", () => {
    expect(
      apostasCtaLabel({ selectedOption: "opt-1", insufficient: true, slipOddBp: 26_100, stake: 20 }),
    ).toBe("Saldo insuficiente");
  });

  it("should show the lock-in label with the payout when an option is selected and affordable", () => {
    expect(
      apostasCtaLabel({ selectedOption: "opt-1", insufficient: false, slipOddBp: 26_100, stake: 20 }),
    ).toBe("Travar aposta · paga 52");
  });

  it("should fall back to the pick-an-option label when selected but the odd is unknown", () => {
    expect(
      apostasCtaLabel({ selectedOption: "opt-1", insufficient: false, slipOddBp: null, stake: 20 }),
    ).toBe("Toque numa opção");
  });

  it("should ask to re-lock at the new odd when the server returned a reconfirm", () => {
    expect(
      apostasCtaLabel({
        selectedOption: "opt-1",
        insufficient: false,
        slipOddBp: 26_100,
        stake: 20,
        reconfirmOddBp: 21_000,
      }),
    ).toBe("Travar a 2,10x?");
  });

  it("should warn about insufficient balance even if a reconfirm is pending", () => {
    expect(
      apostasCtaLabel({
        selectedOption: "opt-1",
        insufficient: true,
        slipOddBp: 26_100,
        stake: 20,
        reconfirmOddBp: 21_000,
      }),
    ).toBe("Saldo insuficiente");
  });
});

describe("apostasCtaState", () => {
  it("should stay enabled with the lock-in label when ready and not pending", () => {
    const s = apostasCtaState({
      pending: false,
      selectedOption: "opt-1",
      insufficient: false,
      slipOddBp: 26_100,
      stake: 20,
    });
    expect(s.label).toBe("Travar aposta · paga 52");
    expect(s.busy).toBe(false);
    expect(s.disabled).toBe(false);
  });

  it("should be busy and disabled while the bet is being placed", () => {
    const s = apostasCtaState({
      pending: true,
      selectedOption: "opt-1",
      insufficient: false,
      slipOddBp: 26_100,
      stake: 20,
    });
    expect(s.busy).toBe(true);
    expect(s.disabled).toBe(true);
  });

  it("should disable the button when no option is selected", () => {
    const s = apostasCtaState({
      pending: false,
      selectedOption: null,
      insufficient: false,
      slipOddBp: null,
      stake: 10,
    });
    expect(s.disabled).toBe(true);
    expect(s.busy).toBe(false);
  });

  it("should disable the button and keep the insufficient label when the balance is short", () => {
    const s = apostasCtaState({
      pending: false,
      selectedOption: "opt-1",
      insufficient: true,
      slipOddBp: 26_100,
      stake: 20,
    });
    expect(s.disabled).toBe(true);
    expect(s.label).toBe("Saldo insuficiente");
  });
});
