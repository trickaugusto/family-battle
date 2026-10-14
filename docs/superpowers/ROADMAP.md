# Family Battle — Roteiro de implementação

Controle de andamento do MVP (Natal 2026). Qualquer sessão nova começa por aqui.

**Specs:** `docs/regras-de-negocio.md` · `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`
**Decisões:** `docs/superpowers/DECISOES.md`
**Revisão pré-início:** `docs/revisao-geral.md`

## Estado atual (14/10/2026)

**Próximo passo: revisar a branch `pre-evento` e abrir o PR do Plano 4.** Depois, planejar o Plano 5 (Dia do evento). O deploy virou o Plano 8.

- Plano 1 (Fundação): **feito** e mergeado na `main` (PR #1).
- Plano 2 (`lib/game`): **feito** e mergeado na `main` (PR #2).
- Plano 3 (Identidade): **feito** e mergeado na `main` (PR #3).
- Plano 4 (Pré-evento): **feito** na branch `pre-evento` (16 tasks, execução native, TDD). 350 testes verdes, lint/typecheck/build limpos. PR aberto, aguardando revisão humana.
- Deploy saiu do escopo do Plano 4 e virou o **Plano 8** (pendente): Vercel `gru1`, Supabase Cloud `sa-east-1`, ping diário. As variáveis do Pix (`PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_AMOUNT_CENTS`, `ORG_WHATSAPP`) e as de Supabase precisam ser configuradas no deploy — o usuário fornece os valores. Imagens de referência (foto da sobremesa) também ficaram pra depois.
- **Bug do seed resolvido** no Plano 4, Task 1: o `supabase/seed.sql` agora está em camelCase e o `parseGameConfig` usa `.strict()`, então chave desconhecida vira erro em vez de cair no default em silêncio.
- **Antes de planejar o Plano 4, leia D7–D10 em `DECISOES.md`:** o escopo mudou de "admin cadastra as pessoas" pra **cadastro aberto** pelo link, com Pix de R$10 pro cozinheiro e o organizador como juiz. A linha 4 da tabela abaixo já reflete isso.
- **Testar à mão no local:** os testes truncam o banco, então o `NTAU` do seed some depois de `npm run test:run`. Pra voltar: `npm run db:reset` (ou re-aplicar `supabase/seed.sql`) e `ADMIN_PIN=<6 dígitos> npm run admin:pin -- --event NTAU < /dev/null`. Não rodar `npm run build` com o `npm run dev` no ar (os dois disputam a pasta `.next`).
- **Notas pro Plano 4 (deixadas pelo Plano 3 + decisões de 14/10):**
  - **Cadastro aberto (D7–D10), não lista prévia.** O organizador manda o link; cada pessoa se cadastra (nome + PIN + "vou cozinhar" / "só como e voto"). A máquina de identidade do Plano 3 (`enterWithPin`, `bindDevice`, hash, `resetPin`) é reaproveitada; muda só a **origem dos nomes**. A tela de entrada vira "Primeira vez? Cadastre-se" + lista de quem já se cadastrou (pra quem volta).
  - `createParticipant` disparado **pela própria pessoa** (não só pelo admin): cria membro + participante + carteira com o papel escolhido e credita os bônus coletivos já pagos com `lateJoinCredits` (B4).
  - **Pagamento Pix (D9):** cozinheiro cai em tela com Pix copia-e-cola (BR Code estático) de R$10 + botão WhatsApp pro comprovante (D10). Entra como "pagamento pendente"; o organizador marca "pago" no painel. Segredos em `.env.local` (chave Pix, nome/cidade do titular, número de WhatsApp) — nunca `NEXT_PUBLIC_`.
  - Tela de Participantes (`/e/[code]/admin/participantes`) ganha **renomear / remover** (organizador como juiz, D8) e o botão de **marcar pago**. Hoje o pagamento é só pílula de leitura.
  - **Bug do seed a corrigir:** `supabase/seed.sql` grava a config em snake_case (`auction_bonus`, `bet`, `windows.qualif_seconds`, `markets`), mas o `parseGameConfig` espera camelCase (`auctionBonus`, `bets`, `windows.qualifMs`, `enabledMarkets`). O zod descarta as chaves desconhecidas e cai nos padrões sem avisar. Quem primeiro depende disso é o `lateJoinCredits` no Plano 4.
- Notas pro Plano 5 (deixadas pela revisão do Plano 2): definir qual `tiebreak_seed` alimenta cada `Rng` (uma semente por transição e ordem fixa de chamadas: `scoreQualif` → `qualifWinners`; uma por `computeAwards`); filtrar as notas só pros pratos confirmados antes de chamar `scoreQualif`/`ingredientHitCredits`/`computeAwards`; converter `bets.locked_odd` com `bpFromNumeric`/`bpToNumeric` (nunca `Number(s) * 10000`).
- **Nota pro Plano 7:** a TV é um PC ligado por HDMI, **sem pareamento** (decisão de 13/10). O spec 2.2 descreve um fluxo de pareamento `kind='tv'` que o MVP não usa; o acesso de leitura da TV (como o navegador da TV lê o evento sem device vinculado) ainda precisa ser definido no Plano 7.

## Como retomar (leia primeiro)

1. Leia este "Estado atual" e a tabela de Planos.
2. **Se há um plano "em andamento":** abra o arquivo dele em `docs/superpowers/plans/` e continue da **primeira checkbox `- [ ]` aberta**; rode `npm run test:run && npm run lint && npm run typecheck` pra confirmar o estado real antes de escrever código.
3. **Se não há plano "em andamento":** o próximo passo é **planejar** o primeiro plano "pendente" (skill `writing-plans`). Não comece a implementar sem o plano escrito e aprovado pelo usuário.
4. Ao terminar cada tarefa de execução: marque as checkboxes no plano, atualize a tabela e o histórico abaixo, e faça commit.
5. O Docker precisa estar rodando pros comandos de banco (`npm run db:start`, `db:reset`).

## Planos (um por subsistema)

| # | Plano | Status | Arquivo |
| --- | --- | --- | --- |
| 1 | Fundação — projeto, Supabase local, migrations, RLS, Drizzle, ledger, idempotência, seed | feito | `plans/2026-10-13-fundacao.md` |
| 2 | `lib/game` — odds, scoring, settlement, pot, draw, boosts, phases, awards, auction, resale (TS puro, TDD) | feito | `plans/2026-10-13-lib-game.md` |
| 3 | Identidade — sessão anônima no servidor, nome + PIN, trocar de pessoa, PIN do admin, reset de PIN | feito | `plans/2026-10-13-identidade.md` |
| 4 | Pré-evento — cadastro aberto pelo link (D7–D10) com Pix do cozinheiro, painel do organizador (renomear/remover/marcar pago), pools, sorteio e re-roll | feito | `plans/2026-10-14-pre-evento.md` |
| 5 | Dia do evento — máquina de fases, check-in, questionário, apostas, revelações, realtime | pendente | — |
| 6 | Leilão e vitrine | pendente | — |
| 7 | TV, patrocínio, troféus e ensaio | pendente | — |
| 8 | Deploy — Vercel `gru1` + Supabase Cloud `sa-east-1` + ping diário contra a pausa do Free | pendente | — |

Status possíveis: **pendente** · **em andamento** · **feito**.

Cada plano roda numa **branch própria** (ex.: `fundacao`) criada a partir de `main`, e termina num **PR** para revisão humana antes do merge. Ver `AGENTS.md`.

## Marco crítico

**Os Planos 1 a 4 e o 8 (deploy) precisam estar em produção antes de liberar o sorteio** (começo de dezembro de 2026). O sorteio acontece ~3 semanas antes do Natal. O deploy (Vercel `gru1` + Supabase Cloud `sa-east-1` + ping diário contra a pausa do plano Free) saiu do Plano 4 e virou o **Plano 8**, que deve ser planejado e executado logo após o merge do Plano 4 — antes do sorteio, não no fim do roteiro.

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
- 13/10/2026 — Plano 1 implementado na branch `fundacao` (execução native, 9 tasks, TDD). 33 testes verdes, lint e typecheck limpos. Self-review da branch feita (fechou corrida de idempotência e cobriu UPDATE/DELETE nos testes de RLS). PR #1 aberto, aguardando revisão/merge. **Próximo: planejar o Plano 2 (`lib/game`).**
- 13/10/2026 — PR #1 mergeado. Plano 2 (`lib/game`) escrito em `plans/2026-10-13-lib-game.md` e aprovado (execução native). Branch `lib-game` criada.
- 13/10/2026 — Plano 2, Task 1: tipos, config do evento (`parseGameConfig`) e `Rng` com semente.
- 13/10/2026 — Plano 2, Task 2: odds travadas em pontos-base e pagamento (`odds.ts`).
- 13/10/2026 — Plano 2, Task 3: abertura de mercados e validação de apostas (`markets.ts`, `bet-rules.ts`).
- 13/10/2026 — Plano 2, Task 4: notas da classificatória e desempate com semente (`scoring.ts`).
- 13/10/2026 — Plano 2, Task 5: numeração da degustação, opções do palpite e regras do questionário (`tasting.ts`, `questionnaire.ts`).
- 13/10/2026 — Plano 2, Task 6: liquidação da classificatória com mercados exclusivos (`settlement.ts`).
- 13/10/2026 — Plano 2, Task 7: duelo, margem, comissão de torcida e divisão do pote (`final.ts`, `pot.ts`).
- 13/10/2026 — Plano 2, Task 8: tamanho mínimo dos pools, sorteio e re-roll (`draw.ts`).
- 13/10/2026 — Plano 2, Task 9: turbinadas pré-sorteadas (`boosts.ts`).
- 13/10/2026 — Plano 2, Task 10: máquina de fases com bloqueios e avisos (`phases.ts`).
- 13/10/2026 — Plano 2, Task 11: bônus de fase, pódio e entrada tardia (`bonuses.ts`).
- 13/10/2026 — Plano 2, Task 12: troféus com elegibilidade e desempate por semente (`awards.ts`).
- 13/10/2026 — Plano 2, Task 13: regras do leilão e da vitrine de revenda (`auction.ts`, `resale.ts`).
- 13/10/2026 — Plano 2, Task 14: teste de pureza do `lib/game`. Revisão da branch inteira (revisor novo): 1 Important (arredondamento de `q4` no meio-ponto pulava o desempate por "gostoso") e a falta de conversão `numeric(8,4)` ↔ pontos-base, ambos corrigidos com teste RED→GREEN; 4 Minors adiados (notas pro Plano 5 no "Estado atual"). 177 testes verdes, lint e typecheck limpos. Plano 2 **feito**; PR aberto. **Próximo: planejar o Plano 3 (Identidade).**
- 13/10/2026 — PR #2 (Plano 2) mergeado na `main`. `semantic-review/` (relatórios locais do revisor) entrou no `.gitignore`. **Próximo: planejar o Plano 3 (Identidade)** numa conversa nova.
- 13/10/2026 — Plano 3 (Identidade) escrito em `plans/2026-10-13-identidade.md` e aprovado (execução native). Branch `identidade` criada a partir de `main`.
- 13/10/2026 — Plano 3 implementado (10 tasks, TDD, native): regras puras de código/PIN/bloqueio (`lib/game/identity.ts`); migration `0006_identity.sql` (coluna `has_pin` gerada, `event_public`/`event_roster` security definer, índice em `devices`); hash de PIN com scrypt e `enterWithPin` (criação, conferência, bloqueio 5×/10min, device por evento, corrida de criação); `switchPerson`, `resetPin` (desvincula todos os aparelhos do alvo) e script `npm run admin:pin`; sessão anônima no servidor + cookie httpOnly de 400 dias + `proxy.ts`; schemas zod e server actions; telas fiéis ao canvas (`/`, `/e/[code]` nome→PIN, início com "Trocar de pessoa", `/e/[code]/admin/participantes`). 239 testes verdes, lint/typecheck/build limpos. Verificação ao vivo contra o Supabase local: sign-in anônimo, criação de PIN, bloqueio e reset. PR aberto. **Próximo: revisão da branch inteira, depois planejar o Plano 4.**
- 14/10/2026 — Revisão da branch inteira (revisor novo): **aprovada**, sem Critical/Important; 2 Minors adiados (scrypt roda com a linha travada em `FOR UPDATE`; lista do admin depende da policy `read_in_event`). Teste visual do usuário achou um flick depois do PIN: a server action grava cookie e o Next redesenha a página na mesma resposta, trocando as boas-vindas pelo início. Corrigido: a action redireciona (`/e/CODE?bem-vindo=1` pra quem criou o PIN, `/e/CODE` pra quem voltou) e as boas-vindas viram tela do servidor com botão, sem timer. 244 testes verdes.
- 14/10/2026 — Decisões D7–D10 (cadastro aberto pelo link, organizador como juiz, Pix estático de R$10 pro cozinheiro, comprovante por WhatsApp) registradas em `DECISOES.md`; mudam o escopo do Plano 4.
- 14/10/2026 — PR #3 (Plano 3) mergeado na `main`. **Próximo: planejar o Plano 4 (Pré-evento + deploy)** numa conversa nova.
- 14/10/2026 — Plano 4 (Pré-evento) escrito em `plans/2026-10-14-pre-evento.md` e aprovado (execução native). Deploy e imagens saíram do escopo. Branch `pre-evento` criada a partir de `main`.
- 14/10/2026 — Plano 4, Task 1: config do seed reescrita em camelCase (fechou o bug do zod descartar chave em snake_case) e schema do `parseGameConfig` com `.strict()`. 247 testes verdes, lint/typecheck limpos.
- 14/10/2026 — Plano 4, Task 2: Pix BR Code estático (`lib/game/pix.ts`) com CRC16-CCITT-FALSE e link de WhatsApp, TS puro. 256 testes verdes.
- 14/10/2026 — Plano 4, Task 3: cadastro aberto (`createParticipant`) com member+participant+carteira, bônus tardios (`lateJoinCredits`) e idempotência; regras puras `normalizeName`/`roleFromChoice`. 271 testes verdes.
- 14/10/2026 — Plano 4, Task 4: troca de papel pela pessoa (`canChangeRole`/`changeOwnRole`, bloqueada se pago) e `setPaid` pelo organizador; checagem de admin extraída pra `identity/admin.ts`. 286 testes verdes.
- 14/10/2026 — Plano 4, Task 5: renomear e remover participante pelo organizador (`manage.ts`); dup de nome por SELECT prévio. 293 testes verdes.
- 14/10/2026 — Plano 4, Task 6: pools de sobremesa e ingrediente (`pools.ts`), cadastro/remoção só em setup. 301 testes verdes.
- 14/10/2026 — Plano 4, Task 7: migration `0007_draw_seed.sql` (coluna `draws.seed`), espelho no Drizzle e teste de RLS confirmando pools/draws invisíveis. 306 testes verdes.
- 14/10/2026 — Plano 4, Task 8: avanço de fase do pré-evento (`loadSnapshot`/`advancePhase`) com pré-condições do `phases.ts` e efeitos de draw_open (não pago→guest) e draw_closed (cria pratos+segredos). 313 testes verdes.
- 14/10/2026 — Plano 4, Task 9: sorteio e re-roll no servidor (`newSeed`/`drawItem`/`rerollItem`) com pool travado e semente gravada. 322 testes verdes.
- 14/10/2026 — Plano 4, Task 10: schemas zod e server actions do pré-evento (participantes, pools, sorteio, fase). 328 testes verdes.
- 14/10/2026 — Plano 4, Task 11: cadastro aberto na entrada (passo "Cadastre-se" → nome+papel → PIN) e tela do Pix copia-e-cola + WhatsApp. 331 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 12: troca de papel e atalho "Pagar inscrição" na home (`roleToggle`). 336 testes verdes.
- 14/10/2026 — Plano 4, Task 13: painel do organizador — participantes (marcar pago/renomear/remover), cadastros (pools com mínimo) e etapas (liberar/fechar sorteio). 342 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 14: tela do sorteio secreto do cozinheiro (sortear + 1 re-roll) e link na home. 346 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 15: script `event:create` (bootstrap de evento sem seed) + `createEvent`. 350 testes verdes.
- 14/10/2026 — Plano 4, Task 16: `.env.example` com os segredos do Pix/WhatsApp; ROADMAP fechado (Plano 4 feito, deploy virou Plano 8). 350 testes verdes, build limpo.
- 14/10/2026 — Plano 4, revisão da branch inteira (revisor novo): **aprovada**. 2 Important corrigidos com TDD — (1) chave de idempotência do cadastro agora é fixa por tentativa (reusada no retry, fecha a duplicação após resposta perdida); (2) nome duplicado concorrente vira `name_taken` via savepoint (`insertMemberUnique`/`renameMemberUnique`), sem 500 nem transação abortada. 1 Minor adiado (título "R$10" fixo vs `PIX_AMOUNT_CENTS`). 354 testes verdes, lint/typecheck/build limpos. **Próximo: PR do Plano 4.**
