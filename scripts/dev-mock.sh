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
# Defaults (sobrescreva por env):
#   MOCK_CODE=NTAU  ADMIN_PIN=135790  MOCK_FAMILY="Teste"  MOCK_EVENT="Natal 2026"  MOCK_ADMIN="Patrick"
#
# Precisa do Docker/Supabase local no ar.
set -euo pipefail

CODE="${MOCK_CODE:-NTAU}"
PIN="${ADMIN_PIN:-135790}"
FAMILY="${MOCK_FAMILY:-Teste}"
EVENT="${MOCK_EVENT:-Natal 2026}"
ADMIN="${MOCK_ADMIN:-Patrick}"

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
  echo "▸ Criando o evento ${CODE} (admin: ${ADMIN})…"
  npm run event:create -- --family "${FAMILY}" --event "${EVENT}" --code "${CODE}" --admin "${ADMIN}" > /dev/null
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
