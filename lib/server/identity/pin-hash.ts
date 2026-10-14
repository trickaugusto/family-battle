import "server-only";

import { randomBytes, scrypt, type ScryptOptions, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;
const MAX_MEM = 64 * 1024 * 1024;

/** scrypt como promessa, com as opções (promisify perde o overload de opções). */
function scryptAsync(pin: string, salt: Buffer, keyLen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pin, salt, keyLen, opts, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

/** Deriva a chave scrypt com os parâmetros fixos deste módulo. */
function derive(pin: string, salt: Buffer): Promise<Buffer> {
  return scryptAsync(pin, salt, KEY_LEN, { N, r: R, p: P, maxmem: MAX_MEM });
}

/** Hash do PIN no formato `scrypt$N$r$p$<saltB64>$<hashB64>`. */
export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const hash = await derive(pin, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Recomputa com os parâmetros do próprio `stored` e compara em tempo constante. */
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[4]!, "base64");
  const expected = Buffer.from(parts[5]!, "base64");
  const actual = await scryptAsync(pin, salt, expected.length, {
    N: Number(parts[1]),
    r: Number(parts[2]),
    p: Number(parts[3]),
    maxmem: MAX_MEM,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
