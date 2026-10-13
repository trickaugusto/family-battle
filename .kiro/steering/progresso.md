---
inclusion: always
---

# Andamento do Family Battle (ler sempre)

Este projeto segue o fluxo do **superpowers** (skills em `~/.kiro/skills/`, globais) para construir o MVP do Family Battle (Natal 2026), um plano por subsistema.

**Leia também `AGENTS.md` na raiz** — é a fonte compartilhada entre ferramentas de IA, com o fluxo, as regras de código e as de segurança. Este steering é o complemento específico do Kiro.

## No início de toda sessão

1. Leia `docs/superpowers/ROADMAP.md` e identifique o **plano ativo** (status "em andamento").
2. Abra o arquivo do plano ativo em `docs/superpowers/plans/` e continue da **primeira checkbox `- [ ]` aberta**.
3. Confirme o estado real rodando `npm test` (e `npm run lint && npm run typecheck`, quando existirem) antes de escrever código.

## Documentos de referência

- Specs: `docs/regras-de-negocio.md` e `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`.
- Decisões já tomadas (D/R/B): `docs/superpowers/DECISOES.md` — não reabrir o que já está lá.
- Revisão pré-início: `docs/revisao-geral.md`.

## Ao terminar cada tarefa

- Marque as checkboxes no arquivo do plano.
- Atualize a tabela de status e o "Histórico" em `docs/superpowers/ROADMAP.md`.
- Faça commit com os arquivos específicos da tarefa (nunca `git add .`; nunca commitar `.env.local`).

## Regras de código (obrigatórias)

- Arquivos pequenos, uma responsabilidade cada (~200 linhas/arquivo, ~40 linhas/função). Dividir schema e server actions por domínio.
- TypeScript strict, sem `any`.
- Validação de entrada com zod nas server actions; queries parametrizadas (Drizzle).
- Segredos só no servidor; `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` nunca com prefixo `NEXT_PUBLIC_`. `.env.local` fora do git.
- Banco: RLS em todas as tabelas; sem policy de escrita pra `anon`/`authenticated`; `pin_hash` fora do grant de `select`; funções SQL `security definer` com `search_path` fixo.
- Dependências com versão exata (sem `^`/`~`).
- Migrations SQL são a fonte da verdade; o schema Drizzle espelha o banco.

## Princípios de arquitetura (do spec)

- O servidor é a autoridade: sorteio, odds, saldo, notas e pagamentos são decididos no servidor.
- O cliente nunca fala direto com o banco: toda escrita por server action, toda leitura por route handler. A única conexão do navegador com o Supabase é o canal de avisos do Realtime.
- Lógica de jogo em TS puro (`lib/game`), sem I/O, com testes unitários.
