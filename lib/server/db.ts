import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "../db/schema";
import { loadServerEnv } from "../env";

const { DATABASE_URL } = loadServerEnv();

// prepare: false é obrigatório com o pooler do Supabase (Supavisor) em modo
// transação. Mantido também no acesso direto para um comportamento uniforme.
const client = postgres(DATABASE_URL, { prepare: false });

export const db = drizzle(client, { schema });

export type Database = typeof db;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Executa `fn` dentro de uma transação Postgres. */
export function withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}
