import "server-only";

import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;

/** Deriva a chave scrypt com os parâmetros fixos deste módulo. */
async function derive(pin: string, salt: Buffer): Promise<Buffer> {
  return (await scryptAsync(pin, salt, KEY_LEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 })) as Buffer;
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
  const actual = (await scryptAsync(pin, salt, expected.length, {
    N: Number(parts[1]),
    r: Number(parts[2]),
    p: Number(parts[3]),
    maxmem: 64 * 1024 * 1024,
  })) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
