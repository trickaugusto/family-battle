# Notas de execução — Fundação

## Gerar o `.env.local` (dev local)

Com o Docker rodando e o Supabase local no ar (`npm run db:start`):

```bash
npx supabase status -o env 2>/dev/null > /tmp/sb.env
set -a; source /tmp/sb.env; set +a
cat > .env.local <<EOF
DATABASE_URL=${DB_URL}
SUPABASE_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}
NEXT_PUBLIC_SUPABASE_URL=${API_URL}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}
EOF
```

O `supabase status -o env` expõe os nomes `DB_URL`, `SERVICE_ROLE_KEY`, `API_URL`, `ANON_KEY` (JWTs legados), que mapeiam para as variáveis que `lib/env.ts` espera. `.env.local` é gitignored.

Observação: esta versão do CLI mostra também chaves novas no formato `sb_publishable_*` / `sb_secret_*` no `status`, mas os testes de RLS e o `@supabase/ssr` usam os JWTs `ANON_KEY` / `SERVICE_ROLE_KEY` do `-o env`.

## Scripts de banco

- `npm run db:start` — sobe o stack local (Docker). Primeira vez baixa as imagens.
- `npm run db:status` — mostra URLs e chaves.
- `npm run db:reset` — recria o banco do zero, aplica as migrations de `supabase/migrations` e roda `supabase/seed.sql`.
- `npm run db:stop` — derruba o stack.

## Produção (nuvem)

As mesmas migrations vão pra nuvem com `supabase link` + `supabase db push`. Não usar `db reset` na nuvem.
