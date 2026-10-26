/**
 * Ensaio em produção: cria ou apaga o evento `TEST` (janelas de aposta de 1 min).
 * Lê o `.env.production.local` (nunca o `.env.local` de dev).
 *
 *   ADMIN_PIN=<6 dígitos> npm run rehearsal -- create
 *   npm run rehearsal -- delete
 */

import { createRehearsal, deleteRehearsal, REHEARSAL_CODE } from "../lib/server/events/rehearsal";

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === "create") {
    const pin = (process.env.ADMIN_PIN ?? "").trim();
    if (!pin) throw new Error("Informe o PIN do admin do ensaio em ADMIN_PIN.");
    const { eventId } = await createRehearsal(pin);
    console.log(`Ensaio ${REHEARSAL_CODE} criado (${eventId}). Admin: Ensaio.`);
    return;
  }
  if (command === "delete") {
    await deleteRehearsal(REHEARSAL_CODE);
    console.log(`Ensaio ${REHEARSAL_CODE} apagado (banco e fotos).`);
    return;
  }
  throw new Error("Uso: npm run rehearsal -- create | delete");
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
