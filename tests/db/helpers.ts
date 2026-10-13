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

/** Esvazia todas as tabelas do schema public para isolar cada teste. */
export async function resetDb(): Promise<void> {
  const tables = await listPublicTables();
  if (tables.length === 0) return;
  const list = tables.map((t) => `public."${t}"`).join(", ");
  await testSql.unsafe(`truncate ${list} restart identity cascade`);
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ"; // sem O, I, L
let codeSeq = 0;

/** Gera um código de evento válido e único por processo de teste. */
export function newCode(): string {
  codeSeq += 1;
  const n = codeSeq;
  const a = CODE_ALPHABET[n % CODE_ALPHABET.length]!;
  const b = CODE_ALPHABET[(n >> 2) % CODE_ALPHABET.length]!;
  const c = CODE_ALPHABET[(n >> 4) % CODE_ALPHABET.length]!;
  const d = CODE_ALPHABET[(n >> 6) % CODE_ALPHABET.length]!;
  return `${a}${b}${c}${d}`;
}
