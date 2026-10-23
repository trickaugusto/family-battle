# AGENTS.md — Family Battle

Instruções para qualquer agente de IA (Kiro, Cursor, Copilot, Codex, Claude Code, etc.) que trabalhe neste repositório. Compartilhado entre ferramentas de propósito; o steering específico do Kiro em `.kiro/steering/` aponta pra cá.

## O que é

MVP do **Family Battle** (Natal 2026): hub de jogos em família com uma batalha de sobremesas e um leilão, ligados por uma economia de moedas. App web único (Next.js + Supabase) com três superfícies: participante (celular), admin e TV.

## Antes de começar qualquer sessão

1. Leia `docs/superpowers/ROADMAP.md` (seção "Estado atual" + tabela de Planos).
2. **Se há um plano "em andamento":** abra o arquivo dele em `docs/superpowers/plans/` e continue da **primeira checkbox `- [ ]` aberta**; confirme o estado com `npm run test:run && npm run lint && npm run typecheck` antes de escrever código.
3. **Se não há plano "em andamento":** o próximo passo é **planejar** o primeiro plano "pendente" com a skill `writing-plans` (salvar em `docs/superpowers/plans/`). Só implemente depois do plano escrito e aprovado pelo usuário. É isto que "bora planejar o próximo passo" significa.
4. Não reabra decisões já tomadas: elas estão em `docs/superpowers/DECISOES.md`.

## Documentos de referência

- Regras de negócio: `docs/regras-de-negocio.md`
- Arquitetura (spec): `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`
- Decisões (D/R/B): `docs/superpowers/DECISOES.md`
- Andamento: `docs/superpowers/ROADMAP.md`
- Planos de implementação: `docs/superpowers/plans/`
- Design das telas (canvas): `Family Battle — Natal 2026.html`. **Não abra esse arquivo** (7,3 MB, com cada artboard duas vezes comprimido). Use `npm run artboard -- "<título>"`, que escreve o markup legível da tela em `.artboards/` (gitignored); `npm run artboard -- --list` mostra os títulos.

## Fluxo de trabalho

- Um **plano por subsistema** (ver ROADMAP). Cada plano é escrito antes de implementar e revisado.
- **TDD obrigatório:** teste primeiro, visto falhar, depois o código mínimo pra passar. Nunca código de produção sem um teste que falhou antes.
- **Uma branch por plano** (ex.: `fundacao`), criada a partir de `main`. Não trabalhar direto na `main`.
- **Um PR por plano** ao final, para revisão humana antes do merge.
- Ao terminar cada tarefa: marcar as checkboxes do plano, atualizar o ROADMAP (status + histórico) e fazer commit com os arquivos específicos (nunca `git add .`).
- Commits pequenos e frequentes, um por tarefa (ou por passo, quando fizer sentido).

## Regras de código

- Arquivos pequenos, **uma responsabilidade cada** (~200 linhas/arquivo, ~40 linhas/função). Dividir schema e server actions por domínio.
- TypeScript **strict**, sem `any`.
- Validação de entrada com **zod** nas server actions; queries parametrizadas (Drizzle).
- Dependências com **versão exata** (sem `^`/`~`).
- Migrations SQL são a **fonte da verdade**; o schema Drizzle espelha o banco.

## Testes

- Nomes de teste **em inglês**, estilo BDD: `should ...`, encadeando com `and ...`; quando usar `describe`, o bloco nomeia o sujeito e o `it(...)` descreve o comportamento. Exemplos: `it("should reject a code with forbidden letters")`, `describe("wallets", () => it("should not allow a negative balance"))`.
- Um comportamento por teste; nome claro que descreve o comportamento, não a implementação.
- Assert sobre comportamento real, não sobre mocks.

## Segurança (inegociável)

- O **servidor é a autoridade**: sorteio, odds, saldo, notas e pagamentos são decididos no servidor. O cliente só exibe.
- O cliente **nunca** escreve no banco direto: toda escrita por server action, toda leitura por route handler. A única conexão do navegador com o Supabase é o canal de avisos do Realtime.
- **RLS** ligada em todas as tabelas. **Nenhuma** policy de INSERT/UPDATE/DELETE para `anon` ou `authenticated`.
- `pin_hash` fica **fora** do grant de `select`. Funções SQL de leitura são `security definer` com `search_path` fixo.
- Segredos só no servidor: `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` **nunca** com prefixo `NEXT_PUBLIC_`. `.env.local` fora do git.
- Idempotência em toda ação que mexe em moedas (`action_keys` + `idempotency_key`).

## Ambientes

- **Local (Docker):** dev e testes. Supabase CLI como devDependency (`npx supabase`), sem instalação global.
- **Cloud (`sa-east-1`), plano Free:** só produção (ensaio e Natal). As mesmas migrations de `supabase/migrations` vão pra nuvem com `supabase db push`. App na Vercel `gru1`.

### Reset é só local; prod é aditivo

- `supabase db reset` (e o `resetDb()` dos testes) é **destrutivo e só local**: dropa tudo, reaplica migrations do zero e roda o `supabase/seed.sql`. Nenhuma alteração de código dispara reset — ele é sempre um gesto manual (ou a suíte de testes).
- O banco de **dev** e o de **teste** são o mesmo container local (porta 54322): rodar a suíte zera os dados de mock. Se o mock sumir, use `npm run seed` (recria sem resetar) ou `npm run dev:mock -- --fresh` (zera e recria tudo).
- **Produção nunca roda reset nem seed.** Schema vai pra nuvem só com `supabase db push`, que aplica **apenas as migrations novas** (aditivo, não dropa dados). O `supabase/seed.sql` é só pra dev — `db push` não o executa.
- O evento de verdade em prod é criado com `npm run event:create` (bootstrap de produção), não pelo `seed.sql`. O evento de mock (`NTAU`/Patrick) nunca chega à nuvem.

## Comandos (após o Plano 1)

- `npm run dev` — servidor de desenvolvimento
- `npm test` / `npm run test:run` — testes (Vitest)
- `npm run lint` / `npm run typecheck` — qualidade
- `npm run db:start` / `db:stop` / `db:reset` — Supabase local (Docker precisa estar rodando)
