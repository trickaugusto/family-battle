import { afterAll, describe, expect, it } from "vitest";

import { queryTestDb, testSql } from "./helpers";

/**
 * Toda foreign key deveria ter um índice de cobertura (índice cuja lista de
 * colunas começa pelas colunas da FK). Sem ele o Postgres varre a tabela ao
 * resolver joins e ao checar a FK em deletes/updates do lado referenciado — o
 * linter do Supabase marca isso como `unindexed_foreign_keys`. Com dezenas de
 * linhas não dói hoje, mas é higiene barata e deixa o advisor zerado.
 *
 * A consulta espelha a heurística do linter: considera coberta a FK cujas
 * colunas são o prefixo de algum índice da tabela.
 */

afterAll(async () => {
  await testSql.end();
});

describe("foreign key indexes", () => {
  it("should cover every public foreign key with an index", async () => {
    const rows = await queryTestDb<{ fk_name: string; table_name: string }>(
      `select c.conname as fk_name, t.relname as table_name
       from pg_constraint c
       join pg_class t on t.oid = c.conrelid
       join pg_namespace n on n.oid = t.relnamespace
       where c.contype = 'f' and n.nspname = 'public'
         and not exists (
           select 1 from pg_index i
           where i.indrelid = c.conrelid
             and (i.indkey::smallint[])[0:array_length(c.conkey, 1) - 1] = c.conkey
         )
       order by t.relname, c.conname`,
    );
    const uncovered = rows.map((r) => `${r.table_name}.${r.fk_name}`);
    expect(uncovered, `foreign keys without a covering index: ${uncovered.join(", ")}`).toEqual([]);
  });

  it("should keep ratings.dish_id covered by an index", async () => {
    const rows = await queryTestDb<{ indexname: string }>(
      `select i.relname as indexname
       from pg_index ix
       join pg_class i on i.oid = ix.indexrelid
       join pg_class t on t.oid = ix.indrelid
       join pg_namespace n on n.oid = t.relnamespace
       join pg_attribute a on a.attrelid = t.oid and a.attnum = ix.indkey[0]
       where n.nspname = 'public' and t.relname = 'ratings' and a.attname = 'dish_id'`,
    );
    expect(rows.length, "no index starts with ratings.dish_id").toBeGreaterThan(0);
  });
});
