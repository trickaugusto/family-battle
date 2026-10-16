/**
 * Enche os pools de sobremesas e ingredientes de um evento com uma lista fixa
 * de teste, pra não cadastrar um por um. Descartável: some no próximo db:reset.
 *
 *   npm run seed:pools                 # usa o evento NTAU
 *   npm run seed:pools -- --code ABCD  # outro código
 */

import { seedPools } from "../lib/server/events/seed-pools";

function arg(argv: string[], flag: string): string | undefined {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const code = arg(process.argv.slice(2), "--code") ?? "NTAU";
  const result = await seedPools(code);
  console.log(
    `Pools de ${result.code}: +${result.desserts} sobremesas, +${result.ingredients} ingredientes (duplicatas ignoradas).`,
  );
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
