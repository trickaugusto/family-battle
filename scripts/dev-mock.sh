#!/usr/bin/env bash
# Prepara um ambiente de teste e sobe o dev server.
#
#   npm run dev:mock            # NÃO apaga nada se o evento já existe: só garante
#                               # pin+pools e sobe o server. Reseta só na 1ª vez.
#   npm run dev:mock -- --fresh # Força zerar o banco e recriar tudo do zero.
#
# Pra só reabrir o server sem mexer em dados: npm run dev
# Pra repovoar sem resetar o banco:            npm run seed
#
# O evento, o admin e os convidados vêm do supabase/seed.sql (aplicado pelo
# db:reset). Aqui só gravamos o PIN e populamos os pools.
#
# Defaults (sobrescreva por env):
#   MOCK_CODE=NTAU  ADMIN_PIN=111111  (admin "Patrick" vem do seed.sql)
#
# Precisa do Docker/Supabase local no ar.
set -euo pipefail

CODE="${MOCK_CODE:-NTAU}"
PIN="${ADMIN_PIN:-111111}"
ADMIN="Patrick"

FRESH=0
for a in "$@"; do [ "$a" = "--fresh" ] && FRESH=1; done

# O evento já existe no banco atual?
event_exists() {
  local n
  n=$(docker exec supabase_db_family-battle psql -U postgres -d postgres -tA \
        -c "select count(*) from events where code='${CODE}';" 2>/dev/null || echo 0)
  [ "${n:-0}" != "0" ]
}

if [ "$FRESH" = "1" ] || ! event_exists; then
  if [ "$FRESH" = "1" ]; then
    echo "▸ --fresh: resetando o banco do zero…"
  else
    echo "▸ Evento ${CODE} não existe ainda — preparando do zero…"
  fi
  if ! npm run db:reset; then
    echo "⚠ O reset falhou (Docker lento?). Tentando de novo em 5s…"
    sleep 5
    npm run db:reset
  fi
  # O `db:reset` já aplica o supabase/seed.sql, que cria o evento ${CODE} com o
  # admin e os convidados de teste. Não recriar aqui (seria duplicate key).
  echo "▸ Gravando o PIN do admin…"
  ADMIN_PIN="${PIN}" npm run admin:pin -- --event "${CODE}" < /dev/null
  echo "▸ Populando sobremesas e ingredientes de teste…"
  npm run seed:pools -- --code "${CODE}"
else
  echo "▸ Evento ${CODE} já existe — mantendo os dados atuais (use --fresh pra zerar)."
fi

echo ""
echo "✓ Evento ${CODE} · PIN do admin ${PIN} · admin ${ADMIN}"
echo "  Participante: http://localhost:3000/e/${CODE}"
echo "  Subindo o dev server…"
echo ""
exec npm run dev
