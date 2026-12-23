/**
 * Pix "copia-e-cola" estático (BR Code / EMVCo), gerado em TS puro, sem
 * dependência nem I/O. Monta os campos TLV e fecha com o CRC16-CCITT.
 * Só o copia-e-cola; a imagem do QR não é necessária (ninguém escaneia a
 * própria tela — o código vai pelo botão de copiar).
 */

/** TLV: id (2 dígitos) + comprimento (2 dígitos, com zero à esquerda) + valor. */
function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

/**
 * CRC16-CCITT-FALSE: polinômio 0x1021, valor inicial 0xFFFF, sem reflexão.
 * Devolve 4 hex maiúsculos. Padrão exigido pelo campo 63 do BR Code.
 */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface PixInput {
  key: string;
  merchantName: string;
  merchantCity: string;
  amountCents: number;
}

/** Monta o payload Pix estático completo, com o CRC no fim. */
export function buildPixPayload(input: PixInput): string {
  const merchantAccount = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", input.key);
  const amount = (input.amountCents / 100).toFixed(2);
  const name = input.merchantName.slice(0, 25);
  const city = input.merchantCity.slice(0, 15);

  const body =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", amount) +
    tlv("58", "BR") +
    tlv("59", name) +
    tlv("60", city) +
    tlv("62", tlv("05", "***"));

  // O CRC cobre tudo, incluindo o id/len do próprio campo 63 ("6304").
  const toCrc = `${body}6304`;
  return `${toCrc}${crc16(toCrc)}`;
}

/**
 * É um copia-e-cola completo (gerado pelo banco)? Começa com o indicador
 * "000201" e termina com o campo 63 trazendo o CRC certo do resto.
 */
export function isPixPayload(value: string): boolean {
  if (!value.startsWith("000201") || value.length < 12) return false;
  const body = value.slice(0, -4);
  return body.endsWith("6304") && crc16(body) === value.slice(-4).toUpperCase();
}

/**
 * Copia-e-cola a exibir: se `key` já é um código completo do banco, usa como
 * veio (só sem espaços nas pontas); senão, monta a partir da chave.
 */
export function resolvePixPayload(input: PixInput): string {
  const key = input.key.trim();
  return isPixPayload(key) ? key : buildPixPayload({ ...input, key });
}

/** Link wa.me com o texto url-encoded, pro botão de comprovante. */
export function whatsappLink(phoneDigits: string, text: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
}
