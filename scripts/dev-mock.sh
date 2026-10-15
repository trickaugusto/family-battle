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
if ! npm run db:reset; then
  echo "⚠ O reset falhou (Docker lento?). Tentando de novo em 5s…"
  sleep 5
  npm run db:reset
fi

echo "▸ Criando o evento ${CODE} (admin: ${ADMIN})…"
if ! npm run event:create -- --family "${FAMILY}" --event "${EVENT}" --code "${CODE}" --admin "${ADMIN}" 2>/dev/null; then
  echo "  (evento ${CODE} já existe — pulando criação)"
fi

echo "▸ Gravando o PIN do admin…"
ADMIN_PIN="${PIN}" npm run admin:pin -- --event "${CODE}" < /dev/null 2>/dev/null || true

echo "▸ Populando sobremesas e ingredientes de teste…"
npm run seed:pools -- --code "${CODE}"

echo ""
echo "✓ Pronto. Evento ${CODE} · PIN do admin ${PIN} · admin ${ADMIN}"
echo "  Participante: http://localhost:3000/e/${CODE}"
echo "  Subindo o dev server…"
echo ""
exec npm run dev
