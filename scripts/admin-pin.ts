/**
 * Grava o PIN do admin de um evento.
 *
 * Interativo (TTY):
 *   npm run admin:pin -- --event NTAU
 *   Pede o PIN de 6 dígitos duas vezes, sem eco, e confere que batem.
 *
 * Não interativo (CI/teste), sem eco e sem passar o PIN por argv:
 *   ADMIN_PIN=123456 npm run admin:pin -- --event NTAU
 */

import { Writable } from "node:stream";
import { createInterface } from "node:readline/promises";

import { normalizeEventCode } from "../lib/game/identity";
import { setAdminPin } from "../lib/server/identity/admin-pin";

function parseEvent(argv: string[]): string {
  const i = argv.indexOf("--event");
  const raw = i >= 0 ? argv[i + 1] : undefined;
  const code = raw ? normalizeEventCode(raw) : null;
  if (!code) {
    console.error("Informe um código válido: npm run admin:pin -- --event NTAU");
    process.exit(1);
  }
  return code;
}

/** Pergunta o PIN duas vezes num TTY, sem ecoar, e confere que batem. */
async function promptPin(code: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  async function ask(q: string): Promise<string> {
    process.stdout.write(q);
    muted = true;
    const answer = await rl.question("");
    muted = false;
    process.stdout.write("\n");
    return answer.trim();
  }
  try {
    const pin = await ask(`PIN do admin para ${code} (6 dígitos): `);
    const confirm = await ask("Digite de novo: ");
    if (pin !== confirm) throw new Error("Os PINs não batem.");
    return pin;
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const code = parseEvent(process.argv.slice(2));
  const fromEnv = process.env.ADMIN_PIN;
  const pin = process.stdin.isTTY ? await promptPin(code) : (fromEnv ?? "").trim();
  if (!pin) {
    throw new Error("Sem TTY: informe o PIN em ADMIN_PIN.");
  }
  await setAdminPin(code, pin);
  console.log(`PIN do admin gravado para ${code}.`);
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
