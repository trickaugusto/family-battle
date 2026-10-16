import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

/**
 * Conexão direta de teste com o Postgres local do Supabase.
 * Usa DATABASE_URL do ambiente (carregado via --env-file=.env.local).
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL não definido — rode os testes com --env-file=.env.local");
}

export const testSql = postgres(connectionString, { prepare: false, max: 10 });

/** Executa SQL cru e devolve as linhas. */
export async function queryTestDb<T extends Record<string, unknown>>(
  query: string,
): Promise<readonly T[]> {
  return testSql.unsafe<T[]>(query);
}

/** Nomes das tabelas do schema public. */
export async function listPublicTables(): Promise<readonly string[]> {
  const rows = await testSql<{ table_name: string }[]>`
    select table_name
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name
  `;
  return rows.map((r) => r.table_name);
}

/**
 * Esvazia todas as tabelas do schema public para isolar cada teste. O TRUNCATE
 * pega ACCESS EXCLUSIVE; se uma transação de um arquivo anterior ainda está
 * liberando (os testes de concorrência ampliam essa janela), o lock pode dar
 * deadlock. Um `lock_timeout` curto + algumas tentativas tornam o reset
 * determinístico em vez de falhar a suíte inteira.
 */
export async function resetDb(): Promise<void> {
  const tables = await listPublicTables();
  if (tables.length === 0) return;
  const list = tables.map((t) => `public."${t}"`).join(", ");
  const stmt = `truncate ${list} restart identity cascade`;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await testSql.begin(async (tx) => {
        await tx.unsafe(`set local lock_timeout = '3s'`);
        await tx.unsafe(stmt);
      });
      return;
    } catch (err) {
      const code = (err as { code?: string }).code;
      // 40P01 = deadlock, 55P03 = lock_timeout: transação anterior ainda saindo.
      if ((code === "40P01" || code === "55P03") && attempt < 5) {
        await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
}

/** Aplica supabase/seed.sql numa base limpa (para testes do seed). */
export async function applySeed(): Promise<void> {
  await resetDb();
  const seedPath = fileURLToPath(new URL("../../supabase/seed.sql", import.meta.url));
  const seedSql = await readFile(seedPath, "utf8");
  await testSql.unsafe(seedSql);
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ"; // sem O, I, L

/** Gera um código de evento válido (4 letras sem O/I/L), aleatório. */
export function newCode(): string {
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx]!;
  }
  return code;
}
