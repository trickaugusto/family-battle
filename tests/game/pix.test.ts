import { describe, expect, it } from "vitest";

import { buildPixPayload, crc16, isPixPayload, resolvePixPayload, whatsappLink } from "../../lib/game/pix";

describe("crc16", () => {
  it("should match the canonical CRC16-CCITT-FALSE check value of '123456789' as 29B1", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("should compute CRC16-CCITT-FALSE of 'ABC' as F508", () => {
    expect(crc16("ABC")).toBe("F508");
  });

  it("should return four uppercase hex digits, zero-padded", () => {
    expect(crc16("")).toMatch(/^[0-9A-F]{4}$/);
  });
});

describe("buildPixPayload", () => {
  const base = {
    key: "pix@example.com",
    merchantName: "FAMILY BATTLE",
    merchantCity: "SAO PAULO",
    amountCents: 1000,
  };

  it("should start with the payload format indicator 000201", () => {
    expect(buildPixPayload(base).startsWith("000201")).toBe(true);
  });

  it("should carry the pix gui and the key in the merchant account field 26", () => {
    const payload = buildPixPayload(base);
    expect(payload).toContain("0014BR.GOV.BCB.PIX");
    expect(payload).toContain("0115pix@example.com");
  });

  it("should encode the amount in reais with two decimals", () => {
    // 1000 centavos → "10.00", comprimento 5 → campo "54" + "05" + "10.00".
    expect(buildPixPayload(base)).toContain("540510.00");
  });

  it("should cap the merchant name at 25 and the city at 15 chars", () => {
    const payload = buildPixPayload({
      ...base,
      merchantName: "A".repeat(40),
      merchantCity: "B".repeat(40),
    });
    expect(payload).toContain("59" + "25" + "A".repeat(25));
    expect(payload).toContain("60" + "15" + "B".repeat(15));
  });

  it("should end with field 63 holding the crc of everything up to and including 6304", () => {
    const payload = buildPixPayload(base);
    const withoutCrc = payload.slice(0, -4);
    expect(withoutCrc.endsWith("6304")).toBe(true);
    expect(payload.slice(-4)).toBe(crc16(withoutCrc));
  });
});

describe("whatsappLink", () => {
  it("should build a wa.me link with url-encoded text", () => {
    expect(whatsappLink("5511999999999", "Oi, tudo bem?")).toBe(
      "https://wa.me/5511999999999?text=Oi%2C%20tudo%20bem%3F",
    );
  });
});

const BANK_PAYLOAD =
  "00020126360014BR.GOV.BCB.PIX0114+5511999999999520400005303986540510.005802BR5925Fulano de Tal da Silva Ex6009SAO PAULO62140510ExEmPlO1236304D4D7";

describe("isPixPayload", () => {
  it("should accept a full copia-e-cola code with a valid crc", () => {
    expect(isPixPayload(BANK_PAYLOAD)).toBe(true);
  });

  it("should reject a plain pix key", () => {
    expect(isPixPayload("+5511999999999")).toBe(false);
  });

  it("should reject a copia-e-cola code with a wrong crc", () => {
    expect(isPixPayload(`${BANK_PAYLOAD.slice(0, -4)}0000`)).toBe(false);
  });
});

describe("resolvePixPayload", () => {
  const rest = { merchantName: "Patrick", merchantCity: "Sao Paulo", amountCents: 1000 };

  it("should use a pasted copia-e-cola code as is and ignore surrounding whitespace", () => {
    expect(resolvePixPayload({ key: ` ${BANK_PAYLOAD}\n`, ...rest })).toBe(BANK_PAYLOAD);
  });

  it("should build the payload from a plain key", () => {
    const input = { key: "+5511999999999", ...rest };
    expect(resolvePixPayload(input)).toBe(buildPixPayload(input));
  });
});
