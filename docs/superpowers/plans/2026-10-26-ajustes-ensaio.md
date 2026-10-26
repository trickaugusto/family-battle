# Ajustes do ensaio em produção — mini-plano

> Pedido do usuário no ensaio com vários aparelhos (26/10), aprovado com "bora corrigir isso aí e já subir". Branch `ajustes-ensaio`, a partir da `main` (pós-PR #15). Um PR, merge squash; o push na `main` publica na Vercel.

### Task 1 — sorteio com saída clara
**Files:** Modify `lib/ui/draw-view.ts` (`canFinish`), `app/e/[code]/sorteio/draw-view.tsx`, `sorteio.module.css`; Test `tests/ui/draw-view.test.ts`.
- [x] RED → GREEN: `canFinish` só depois de sobremesa e ingrediente sorteados (com ou sem re-roll usado).
- [x] Botão principal "Pronto, voltar ao início" quando `canFinish`; "Rodar novamente" fica como secundário enquanto houver re-roll.

### Task 2 — voltar ao início com ênfase depois de votar
**Files:** Modify `app/e/[code]/degustacao/degustacao-view.tsx` + CSS (tela "Notas enviadas"), `app/e/[code]/final/final-view.tsx` + CSS (tela "Voto registrado").
- [x] "Voltar ao início" vira botão principal nessas duas telas (só visual; o link já existia). No meio do questionário continua discreto.

### Task 3 — vendas e revendas sem item escondido
**Files:** Modify `lib/ui/tv/auction-view.ts` (limite do feed), `lib/server/read/auction.ts` (`RECENT`), `app/tv/[code]/scenes/auction/*`; Tests `tests/ui/tv-auction-view.test.ts`, `tests/server/read/auction.test.ts`.
- [x] RED → GREEN: o feed da TV guarda até 20 linhas; `readAuction` devolve até 20 vendas recentes (antes 5).
- [x] Painel "VENDAS E REVENDAS" da TV com a lista rolável (título fixo); antes cortava com `overflow: hidden`.

### Task 4 — fecho
- [x] Suíte completa, lint, typecheck, build; `npm run seed`; ROADMAP; PR; merge.

**Resultado (26/10):** suíte completa 1066 testes verdes em 159 arquivos; lint, typecheck e build limpos. Painel da TV conferido no navegador com 14 vendas no mock: a lista rola até a primeira venda, título fixo. As telas do sorteio e do voto mudaram só de botão (o link já existia).

### Task 5 — build de preview da Vercel sem segredos
O preview da branch falhou no `next build` ("Failed to collect configuration"): `lib/server/db.ts` lia `DATABASE_URL` no import, e os segredos só existem no ambiente Production (de propósito: preview não aponta pro banco de produção).
- [x] RED → GREEN: `tests/server/db-lazy.test.ts` (o módulo carrega sem env; o primeiro uso sem `DATABASE_URL` lança). A conexão abre no primeiro uso, atrás de um `Proxy`.
- [x] `next build` com `DATABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` vazios passa; suíte completa 1068 testes verdes em 160 arquivos.

