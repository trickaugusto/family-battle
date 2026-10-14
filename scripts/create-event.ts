/**
 * Cria um evento do zero (bootstrap de produção, sem o seed).
 *
 *   npm run event:create -- --family "Família Oliveira" --event "Natal 2026" --code NTAU --admin Patrick
 *
 * Depois, grave o PIN do admin:
 *   ADMIN_PIN=<6 dígitos> npm run admin:pin -- --event NTAU
 */

import { createEvent } from "../lib/server/events/create-event";

function arg(argv: string[], flag: string): string | undefined {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const familyName = arg(argv, "--family");
  const eventName = arg(argv, "--event");
  const code = arg(argv, "--code");
  const adminName = arg(argv, "--admin");

  if (!familyName || !eventName || !code || !adminName) {
    console.error(
      'Uso: npm run event:create -- --family "Família" --event "Natal 2026" --code NTAU --admin Patrick',
    );
    process.exit(1);
  }

  const result = await createEvent({ familyName, eventName, code, adminName });
  console.log(`Evento ${result.code} criado (${result.eventId}).`);
  console.log(`Agora grave o PIN do admin: ADMIN_PIN=<6 dígitos> npm run admin:pin -- --event ${result.code}`);
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
