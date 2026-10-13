# Family Battle — Roteiro de implementação

Controle de andamento do MVP (Natal 2026). Qualquer sessão nova começa por aqui.

**Specs:** `docs/regras-de-negocio.md` · `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`
**Decisões:** `docs/superpowers/DECISOES.md`
**Revisão pré-início:** `docs/revisao-geral.md`

## Como retomar (leia primeiro)

1. Leia este ROADMAP e descubra o **plano ativo** (status "em andamento").
2. Abra o arquivo do plano ativo em `docs/superpowers/plans/` e continue da **primeira checkbox `- [ ]` aberta**.
3. Rode `npm test` (e `npm run lint && npm run typecheck`, quando já existirem) pra confirmar o estado real antes de continuar.
4. Ao terminar cada tarefa: marque as checkboxes no plano, atualize a tabela abaixo e faça commit.
5. O Docker precisa estar rodando pros comandos de banco (`npm run db:start`, `db:reset`).

## Planos (um por subsistema)

| # | Plano | Status | Arquivo |
| --- | --- | --- | --- |
| 1 | Fundação — projeto, Supabase local, migrations, RLS, Drizzle, ledger, idempotência, seed | feito | `plans/2026-10-13-fundacao.md` |
| 2 | `lib/game` — odds, scoring, settlement, pot, draw, boosts, phases, awards, auction, resale (TS puro, TDD) | pendente | — |
| 3 | Identidade — sessão anônima no servidor, nome + PIN, trocar de pessoa, PIN do admin, reset de PIN | pendente | — |
| 4 | Pré-evento + deploy — cadastro de pessoas e pools, pagamento, sorteio e re-roll; Vercel + nuvem + ping diário | pendente | — |
| 5 | Dia do evento — máquina de fases, check-in, questionário, apostas, revelações, realtime | pendente | — |
| 6 | Leilão e vitrine | pendente | — |
| 7 | TV, patrocínio, troféus e ensaio | pendente | — |

Status possíveis: **pendente** · **em andamento** · **feito**.

Cada plano roda numa **branch própria** (ex.: `fundacao`) criada a partir de `main`, e termina num **PR** para revisão humana antes do merge. Ver `AGENTS.md`.

## Marco crítico

**Planos 1 a 4 precisam estar em produção antes de liberar o sorteio** (começo de dezembro de 2026). O sorteio acontece ~3 semanas antes do Natal, então o deploy (Vercel `gru1` + Supabase Cloud `sa-east-1` + ping diário contra a pausa do plano Free) entra no fim do plano 4, não no plano 7.

## Ambientes (Supabase)

- **Local (Docker):** dev e testes. Supabase CLI como devDependency (`npx supabase`), sem instalação global. Não pausa, não custa.
- **Cloud (`sa-east-1`), plano Free:** só produção (ensaio e Natal). As mesmas migrations de `supabase/migrations` vão pra nuvem com `supabase db push`. App na Vercel `gru1`.

## Regras de código (valem pra todos os planos)

- Arquivos pequenos, uma responsabilidade cada (meta ~200 linhas/arquivo, ~40 linhas/função). Dividir schema e server actions por domínio.
- TypeScript strict, sem `any`.
- Validação de entrada com zod nas server actions; queries parametrizadas (Drizzle).
- Segredos só no servidor; `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` nunca com prefixo `NEXT_PUBLIC_`. `.env.local` fora do git.
- Banco: RLS em todas as tabelas; sem policy de escrita pra `anon`/`authenticated`; `pin_hash` fora do grant de `select`; funções SQL `security definer` com `search_path` fixo.
- Dependências com versão exata (sem `^`/`~`).
- Migrations SQL são a fonte da verdade; o schema Drizzle espelha o banco.

## Skills (superpowers)

Instaladas **globalmente** em `~/.kiro/skills/` (valem pra todos os projetos; fora do git deste repo).
Origem: `obra/superpowers` @ `bb92a77741419a4ab5f06e711a283343f1ada0c3`.
Fluxo em uso: `writing-plans` (escrever cada plano) → `executing-plans` ou `subagent-driven-development` (executar), com `test-driven-development` e `verification-before-completion`.

## Pendências do usuário (não bloqueiam o código)

- [ ] Preço de cada cota de patrocínio (Entrada, Master, Ouro, Prata).
- [ ] Destino do dinheiro dos patrocínios.
- [ ] Data e horário do evento (noite de 24 ou almoço de 25).

## Histórico

- 13/10/2026 — Skills do superpowers instaladas globalmente. Docs de andamento criados. Arquivo de regras renomeado pra `docs/regras-de-negocio.md`.
- 13/10/2026 — Plano 1 (Fundação) escrito em `plans/2026-10-13-fundacao.md` e revisado (self-review da skill).
- 13/10/2026 — Plano 1 implementado na branch `fundacao` (execução native, 9 tasks, TDD). 30 testes verdes, lint e typecheck limpos. Falta a revisão final de branch e o PR. Próximo: Plano 2 (`lib/game`).
