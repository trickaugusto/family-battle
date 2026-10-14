#!/usr/bin/env bash
# Sobe um ambiente de teste do zero e inicia o dev server, num comando só:
#   reset do banco -> cria o evento -> grava o PIN do admin -> popula os pools -> next dev
#
# Uso:
#   npm run dev:mock
#
# Defaults (sobrescreva por env se quiser):
#   MOCK_CODE=NTAU  ADMIN_PIN=135790  MOCK_FAMILY="Teste"  MOCK_EVENT="Natal 2026"  MOCK_ADMIN="Patrick"
#
# Precisa do Docker/Supabase local no ar. Descartável: tudo some no próximo reset.
set -euo pipefail

CODE="${MOCK_CODE:-NTAU}"
PIN="${ADMIN_PIN:-135790}"
FAMILY="${MOCK_FAMILY:-Teste}"
EVENT="${MOCK_EVENT:-Natal 2026}"
ADMIN="${MOCK_ADMIN:-Patrick}"

echo "▸ Resetando o banco local (aplica todas as migrations)…"
npm run db:reset

echo "▸ Criando o evento ${CODE} (admin: ${ADMIN})…"
npm run event:create -- --family "${FAMILY}" --event "${EVENT}" --code "${CODE}" --admin "${ADMIN}"

echo "▸ Gravando o PIN do admin…"
ADMIN_PIN="${PIN}" npm run admin:pin -- --event "${CODE}" < /dev/null

echo "▸ Populando sobremesas e ingredientes de teste…"
npm run seed:pools -- --code "${CODE}"

echo ""
echo "✓ Pronto. Evento ${CODE} · PIN do admin ${PIN} · admin ${ADMIN}"
echo "  Participante/TV: http://localhost:3000/e/${CODE}"
echo "  Subindo o dev server…"
echo ""
exec npm run dev
