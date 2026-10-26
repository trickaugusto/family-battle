import "server-only";

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "../db/schema";
import { loadServerEnv } from "../env";

export type Database = PostgresJsDatabase<typeof schema>;

let instance: Database | null = null;

/**
 * Abre a conexão no primeiro uso, não no import: o `next build` importa os
 * route handlers pra coletar a config, e o build de preview da Vercel não tem
 * os segredos de produção. Sem `DATABASE_URL`, o primeiro acesso lança.
 */
function connect(): Database {
  if (instance) return instance;
  const { DATABASE_URL } = loadServerEnv();
  // prepare: false é obrigatório com o pooler do Supabase (Supavisor) em modo
  // transação. Mantido também no acesso direto para um comportamento uniforme.
  instance = drizzle(postgres(DATABASE_URL, { prepare: false }), { schema });
  return instance;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const real = connect();
    const value: unknown = Reflect.get(real, prop, real);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(real) : value;
  },
});

export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Executa `fn` dentro de uma transação Postgres. */
export function withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}
