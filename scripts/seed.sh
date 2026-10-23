#!/usr/bin/env bash
# Garante evento + PIN do admin + pools SEM resetar o banco (não apaga nada).
# Útil pra repovoar depois de testar, ou se o evento sumiu por um reset avulso.
#
#   npm run seed
#
# Defaults iguais ao dev:mock (MOCK_CODE, ADMIN_PIN, MOCK_FAMILY, MOCK_EVENT, MOCK_ADMIN).
set -euo pipefail

CODE="${MOCK_CODE:-NTAU}"
PIN="${ADMIN_PIN:-111111}"
FAMILY="${MOCK_FAMILY:-Teste}"
EVENT="${MOCK_EVENT:-Natal 2026}"
ADMIN="${MOCK_ADMIN:-Patrick}"

echo "▸ Garantindo o evento ${CODE}…"
if ! npm run event:create -- --family "${FAMILY}" --event "${EVENT}" --code "${CODE}" --admin "${ADMIN}" 2>/dev/null; then
  echo "  (evento ${CODE} já existe — pulando criação)"
fi

echo "▸ Gravando o PIN do admin…"
ADMIN_PIN="${PIN}" npm run admin:pin -- --event "${CODE}" < /dev/null 2>/dev/null || true

echo "▸ Populando sobremesas e ingredientes…"
npm run seed:pools -- --code "${CODE}"

echo "✓ Pronto. Evento ${CODE} · PIN ${PIN}."
