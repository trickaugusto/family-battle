# Plano 4 — Pré-evento (cadastro aberto, Pix, painel, pools e sorteio)

> **Pra quem executa:** use superpowers:executing-plans. Os passos usam checkbox `- [ ]`. A Task 1 começa criando a branch e salvando este plano em `docs/superpowers/plans/2026-10-14-pre-evento.md`. Execução **native** aprovada pelo usuário: implemente todas as tasks nesta sessão, uma de cada vez, TDD (RED → GREEN), um commit por task com arquivos específicos. Ao final, um revisor novo (modelo mais capaz) revisa a branch inteira antes do PR.

**Objetivo:** levar o evento de "criado" até "sorteio fechado" — cadastro aberto pelo link (nome + PIN + papel), Pix de R$10 do cozinheiro por copia-e-cola, painel do organizador (participantes com renomear/remover/marcar pago, pools de sobremesa e ingrediente, liberar e fechar o sorteio) e o sorteio secreto com 1 re-roll.

**Arquitetura:**
- Reaproveita a máquina de identidade do Plano 3. `createParticipant` nasce aqui como função em `lib/server/participants/` que cria member + participant + wallet, credita `lateJoinCredits` com `applyCoins` e vincula o aparelho, tudo em uma transação com `withTx`.
- O cadastro deixa de ler uma lista prévia: a tela de entrada ganha "Primeira vez? Cadastre-se" além da lista de quem já se cadastrou (reaproveitada do `event_roster`).
- Troca de papel e marcação de pago seguem o padrão do Plano 3: regra pura em `lib/game/` (sem I/O), função com banco em `lib/server/`, server action fina só com zod + sessão.
- Pools, sorteio e avanço de fase usam o `lib/game` existente (`draw.ts`, `phases.ts`, `bonuses.ts`) sem alterá-lo; o servidor adiciona só o I/O (travar linhas, gravar, emitir nada — Realtime fica pro Plano 5).
- O Pix é um BR Code estático EMV gerado por função pura própria (`lib/game/pix.ts`), com CRC16-CCITT, sem dependência nova. Só copia-e-cola; sem imagem de QR.

**Stack:** Next 16.4, @supabase/ssr, Drizzle/postgres.js, zod 4.6.7 (`.strict()` na config), `crypto.randomInt` (no servidor, pra semente do sorteio), Vitest, CSS Modules. Nenhuma dependência nova.

**Specs:**
- Arquitetura: `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` §2.3, §3.1, §3.2, §4 (transições `draw_open` e `draw_closed`), §6.6.
- `docs/regras-de-negocio.md`: "Inscrição e prêmio", "Entrada no app", "Sorteio das sobremesas".
- `docs/superpowers/DECISOES.md`: D6, D7, D8, D9, D10, B4; e os segredos de servidor do Plano 4.
- Canvas: "Celular · Sorteio", "Admin · Cadastros", "Admin · Painel do evento".

## Decisões confirmadas com o usuário (14/10)

- **Deploy fica fora deste plano.** Vira um plano separado depois. Este plano atualiza o ROADMAP pra refletir a divisão (tabela e "Marco crítico").
- **Imagens ficam fora deste plano.** Pool de sobremesas só com nome + link ou texto de receita. `desserts.photo_path` existe no banco mas fica sem uso aqui.
- **A pessoa troca o próprio papel** (cozinhar ↔ só come e vota) enquanto a fase for `setup`, **exceto se já estiver marcada como paga**: nesse caso a troca é bloqueada (qualquer ajuste é manual no banco). Papel e pagamento são colunas separadas; "cozinhar exige pagar" não trava a troca, só decide o que acontece no sorteio (D6: cozinheiro não pago vira `guest` ao abrir o sorteio).
- **Só o organizador marca pago** (D9: confere o comprovante e marca). A pessoa nunca se marca.
- **O plano para em `draw_closed`** (inclusive). O `advancePhase` nasce aqui só com os efeitos de `draw_open` e `draw_closed`; as outras transições são do Plano 5.
- **Bug do seed:** reescrever `supabase/seed.sql` em camelCase, cobrir com teste que roda `parseGameConfig`, e trocar o schema do zod pra `.strict()`.

## Restrições globais

**Fluxo e código**
- Branch `pre-evento` a partir de `main` atualizada. Um commit por task, um PR no fim.
- `git add` com arquivos específicos. Nunca `git add .`; nunca commitar `.env.local`.
- TS strict, sem `any`. `import type` (por `verbatimModuleSyntax`) e imports relativos (sem alias `@/`).
- Arquivos de até ~200 linhas e funções de até ~40.
- Testes em `tests/`, nomes em inglês estilo BDD (`describe` nomeia o sujeito, `it("should …")`). Um comportamento por teste.
- Dependências novas: nenhuma. Se surgir necessidade, parar e perguntar.
- Ciclo de cada task: escrever o teste → `npx vitest run <arquivo>` (FAIL) → código → mesmo comando (PASS) → `npm run test:run && npm run lint && npm run typecheck` (PASS) → marcar as checkboxes do plano e atualizar o Histórico do ROADMAP → commit só com os arquivos da task.

**Regras de negócio (valores exatos)**
- Papel no cadastro: "vou cozinhar" → `role='cook'`, `cook_status='active'`, `paid=false`; "só como e voto" → `role='guest'`, `cook_status=null`, `paid=false`.
- Inscrição do cozinheiro: R$10 = `ENTRY_FEE_CENTS` (1000), já em `lib/game/config.ts`.
- Mínimo pra abrir o sorteio: ≥ 3 cozinheiros pagos (`MIN_COOKS`), pool de sobremesas ≥ `minDessertPool(paidCooks)` = `ceil(1,5·n)`, pool de ingredientes ≥ `minIngredientPool(paidCooks)` = `max(ceil(1,5·n), 4)` — tudo já em `draw.ts`/`phases.ts`.
- 1 re-roll por pessoa, na sobremesa **ou** no ingrediente; o descartado volta pro pool com `discarded_at` gravado no draw antigo, e o novo sorteio o exclui. Não há volta.
- Sorteio e re-roll geram a semente no servidor com `crypto.randomInt(0, 2**32)` e passam pro `createRng`; a semente é gravada no draw (coluna nova `seed`), pra reproduzir.
- `advancePhase` só aceita `setup→draw_open` e `draw_open→draw_closed` neste plano; qualquer outro alvo é recusado com `invalid_transition`.
- Efeito de `draw_open`: cozinheiro com `paid=false` vira `role='guest'`, `cook_status=null`. Efeito de `draw_closed`: cria um `dishes` + `dish_secrets` por cozinheiro ativo (um prato por cozinheiro), copiando `cook_id`, `dessert_id`, `ingredient_id` do draw ativo.

**Segredos de servidor (D9/D10)** — entram em `.env.local` e no `.env.example` (só nomes, nunca valores), nunca com `NEXT_PUBLIC_`:
- `PIX_KEY` (chave Pix), `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY` (exigidos pelo BR Code), `PIX_AMOUNT_CENTS` (default 1000), `ORG_WHATSAPP` (número com DDI, só dígitos). O usuário passa os valores na hora de executar.

**Visual** — reusar os tokens do Plano 3 (CSS Modules por rota, tokens do canvas listados em `docs/superpowers/plans/2026-10-13-identidade.md`). Telas de celular 390×844.

**Textos novos** (o canvas não cobre tudo; a lista fecha aqui)
- Entrada, botão de cadastro: "Primeira vez? Cadastre-se".
- Entrada, lista de quem voltou: título "Já se cadastrou? Toque no seu nome".
- Cadastro, escolha de papel: "Vou cozinhar" / "Só como e voto".
- Pix, cozinheiro: título "Pague a inscrição de R$10", sub "Pix copia-e-cola. Depois mande o comprovante no WhatsApp do organizador.", botões "Copiar código Pix" (→ "Código copiado") e "Mandar comprovante no WhatsApp", nota "O organizador confirma o pagamento no painel."
- Home, pílula de pagamento pendente de cozinheiro (reusa "inscrição pendente"); link "Pagar inscrição" leva pra tela do Pix.
- Troca de papel na home: botão "Vou cozinhar" / "Só como e voto"; se `paid=true`: nota "Inscrição paga. Pra trocar de papel, fale com o organizador."
- Painel do organizador (etapas): chips "INSCRIÇÕES ABERTAS" / "SORTEIO ABERTO"; CTAs "Liberar sorteio" / "Fechar o sorteio e montar os pratos"; avisos vindos de `checkTransition`.
- Participantes, ações novas: "Marcar pago" (→ "Pago"), "Renomear", "Remover" (confirma: "Remover {nome}? Isso apaga a carteira e o extrato.").
- Cadastros, abas: "Sobremesas" / "Ingredientes"; forms "Nova sobremesa" (placeholder "Nome, ex: Torta de nozes" + "Link ou texto da receita sugerida") e "Novo ingrediente secreto" (placeholder "Ex: Cardamomo"); pílula de mínimo verde quando ≥ mínimo, vermelha quando abaixo.
- Sorteio (celular): reusar os textos do canvas ("Seu sorteio secreto", "VOCÊ VAI FAZER", "INGREDIENTE SECRETO", "Trocar sobremesa"/"Trocar ingrediente", "O descartado volta pro pool e não dá pra voltar atrás", "Re-roll usado · essa é a definitiva").

## Review Focus

1. **Nome repetido no cadastro.** Duas pessoas tentam "Tia Lu". `members` tem `unique(family_id, name)`: o segundo cadastro tem que falhar com uma mensagem clara ("Esse nome já foi usado"), não com erro 500 cru (Task 3).
2. **Cadastro no meio do evento credita bônus duplicado.** Quem se cadastra depois de `checkin` recebe `start` uma vez só; `createParticipant` com idempotência não credita de novo numa segunda chamada da mesma `idempotency_key` (Task 3).
3. **Re-roll esvazia o pool.** O pool tem só o item que a pessoa já tirou; `planReroll` lança `no_alternative` e o servidor devolve erro sem gravar nada nem perder o sorteio atual (Task 9).
4. **Dois cozinheiros sorteiam a última sobremesa ao mesmo tempo.** O `FOR UPDATE` serializa: um leva, o outro re-sorteia entre os que restam ou recebe "pool vazio"; nunca dois draws apontam pro mesmo item (Task 9).
5. **Fechar o sorteio com cozinheiro sem sortear.** `draw_closed` é bloqueado (`cooksWithoutDraw > 0`), e nenhum `dishes`/`dish_secrets` é criado; a transação não deixa estado meio-feito (Task 8).

---

## Tarefas

### Task 1: Branch, plano, correção do seed e `.strict()` na config

**Objetivo:** abrir a branch, salvar o plano, corrigir o bug do seed (snake_case → camelCase) e endurecer o schema do zod.

**Arquivos:**
- Criar: `docs/superpowers/plans/2026-10-14-pre-evento.md` (este plano)
- Modificar: `supabase/seed.sql`, `lib/game/config.ts`, `docs/superpowers/ROADMAP.md`
- Modificar/criar teste: `tests/db/seed.test.ts`, `tests/game/config.test.ts`

**Interfaces:**
- Produces: `parseGameConfig` passa a rejeitar chave desconhecida (zod `.strict()` em cada objeto: `coinsSchema`, `betsSchema`, `windowsSchema` e `gameConfigSchema`).

- [x] **Step 1: Branch e plano.**
- [x] **Step 2: Testes que falham.**
- [x] **Step 3: Ver falhar.**
- [x] **Step 4: Implementar.** Seed em camelCase; `.strict()` nos quatro objetos zod.
- [x] **Step 5: Ver passar** + `npm run test:run && npm run lint && npm run typecheck`.
- [x] **Step 6: Commit** `fix(game): config do seed em camelCase e schema strict`

### Task 2: Pix BR Code estático (`lib/game/pix.ts`) ✅
`crc16`, `buildPixPayload`, `whatsappLink`. CRC16-CCITT-FALSE validado contra o vetor canônico "123456789"→0x29B1 (o vetor "ABC"→9DD6 do rascunho estava errado; o certo é F508).

### Task 3: `createParticipant` e regras puras de cadastro ✅
`lib/game/registration.ts` (`normalizeName`, `roleFromChoice`), `lib/server/participants/create.ts` (`createParticipant` com `withIdempotency` + `lateJoinCredits`). `withIdempotency` passou a aceitar `participantId: string | null` (a reserva do cadastro não tem participante ainda). Dup-check do nome fica dentro do fn idempotente, pra o replay devolver o resultado gravado.

### Task 4: Trocar papel e marcar pago ✅
`lib/game/role-change.ts` (`canChangeRole`), `lib/server/participants/role.ts` (`changeOwnRole`), `pay.ts` (`setPaid`). Checagem de admin extraída de `reset.ts` pra `lib/server/identity/admin.ts` (`adminEventId`), reusada por todas as ações de organizador.

### Task 5: Renomear e remover participante ✅
`lib/server/participants/manage.ts` (`renameParticipant`, `removeParticipant`). Dup de nome checada por SELECT antes do UPDATE (capturar 23505 dentro da transação a abortaria e o commit re-lançaria).

### Task 6: Pools de sobremesa e ingrediente ✅
`lib/server/pools/pools.ts` (`addDessert`, `addIngredient`, `removeDessert`, `removeIngredient`). Só em `setup`; remove só item `available`.

### Task 7: Migration do `draws.seed`, espelho Drizzle e visibilidade ✅
`supabase/migrations/0007_draw_seed.sql` (coluna `seed bigint`), espelho em `lib/db/schema/battle.ts`, `tests/rls/pools-hidden.test.ts` (pools/draws invisíveis + pool_count + coluna seed).

### Task 8: Avanço de fase do pré-evento ✅
`lib/server/phase/snapshot.ts` (`loadSnapshot`), `lib/server/phase/advance.ts` (`advancePhase`). Só setup→draw_open→draw_closed; efeitos: não pago vira guest, draw_closed cria dishes+dish_secrets.

### Task 9: Sorteio e re-roll no servidor ✅
`lib/server/draw/seed.ts` (`newSeed`), `lib/server/draw/draw.ts` (`drawItem`, `rerollItem`). FOR UPDATE no pool; re-roll escolhe o novo item antes de descartar o atual (se não há alternativa, nada muda).

### Task 10: Schemas zod e server actions do pré-evento ✅
`lib/server/preevent/schemas.ts`, `lib/server/actions/{participants,pools,draw,phase}.ts`. Actions finas: parse → sessão → core → revalidate/redirect. `removeDessertAction`/`removeIngredientAction` (nomes concretos no lugar do genérico `removeItemAction`).

### Task 11: Cadastro aberto na entrada e tela do Pix ✅
`entry-flow.tsx`/`name-step.tsx`/`entry-state.ts` ampliados (passo `signup`), `signup-step.tsx`, `pix/page.tsx`, `pix/pix-view.tsx`, `lib/ui/pix-view.ts`. `registerAction` não redireciona (a pessoa ainda cria o PIN). Build do Next passa.

### Task 12: Troca de papel e atalho de pagamento na home ✅
`home.tsx` ampliado (action card), `role-toggle.tsx`, `lib/ui/role-toggle-view.ts`. Cozinheiro pendente vê "Pagar inscrição" → /pix; troca de papel em setup com nota de bloqueio se pago.

### Task 13: Painel do organizador — participantes, cadastros e etapas ✅
`participantes/page.tsx` + `row-actions.tsx`, `admin/page.tsx` + `advance-button.tsx` + `lib/ui/panel-view.ts`, `admin/cadastros/page.tsx` + `pool-form.tsx` + `lib/ui/pools-view.ts` + `lib/server/pools/read.ts`. `AdvanceResult` ganhou `kind: "blocking" | "needs_confirm"` pra UI distinguir bloqueio de confirmação.

### Task 14: Tela do sorteio do cozinheiro ✅
`sorteio/page.tsx` + `draw-view.tsx` + `lib/ui/draw-view.ts` + `lib/server/draw/read.ts`; link "Sortear" na home. Re-roll só aparece com os dois tipos sorteados.

### Task 15: Script de bootstrap de evento ✅
`scripts/create-event.ts`, `lib/server/events/create-event.ts` (config canônica do `DEFAULT_CONFIG`), script `event:create` no package.json. Testado ao vivo contra o Supabase local.

### Task 16: Fechamento do plano — ROADMAP, `.env.example` e PR ✅
ROADMAP (Plano 4 feito, deploy vira Plano 8, bug do seed resolvido), `.env.example` com os segredos do Pix/WhatsApp, PR.

---

**Fica de fora, de propósito:** deploy (Vercel/nuvem/ping diário — Plano 8), imagens de referência, check-in e dia do evento (Plano 5), Realtime, leilão (Plano 6), TV e troféus (Plano 7).
