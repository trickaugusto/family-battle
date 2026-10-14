# Plano 5 — Dia do evento (fases, questionário, apostas, revelações, tempo real)

> **Pra quem executa:** use superpowers:executing-plans. Os passos usam checkbox `- [ ]`. A Task 1 começa criando a branch `dia-do-evento` a partir de `main` e salvando este plano em `docs/superpowers/plans/2026-10-15-dia-do-evento.md`. Execução **native** aprovada pelo usuário: implemente todas as tasks nesta sessão, uma de cada vez, TDD (RED → GREEN), um commit por task com arquivos específicos. Ao final, um revisor novo (modelo mais capaz) revisa a branch inteira antes do PR.

**Objetivo:** levar o evento de `draw_closed` até `grand_reveal` — check-in e numeração, degustação com questionário, apostas da classificatória e da final com odds ao vivo e turbinadas, revelações controladas pelo celular do admin, carteira e extrato, tudo com o tempo real "aviso + recarga" do spec.

**Arquitetura:**
- O `advancePhase` existente (`lib/server/phase/advance.ts`) ganha os efeitos das transições `checkin → tasting → qualif_betting → qualif_revealed → final_voting → final_betting → grand_reveal`, cada efeito aplicado na mesma transação, reusando `transitionCredits`, `podiumCredits`, `applyCoins` e `withIdempotency`. A constante `ALLOWED` passa a incluir essas fases. O plano **para em `grand_reveal`**; as transições `auction` (Plano 6) e `closed` (Plano 7) não entram.
- `loadSnapshot` (`lib/server/phase/snapshot.ts`) passa a preencher os campos do dia (`confirmedDishes`, `unconfirmedDishes`, `qualifVoters`, `finalVoters`, `betWindowClosesAtMs`) em vez dos zeros fixos.
- Toda a lógica de jogo já existe pura em `lib/game` (odds, scoring, settlement, final, pot, boosts, tasting, questionnaire, bonuses) e está testada. O servidor só adiciona o I/O: travar linhas, ler, gravar, creditar e emitir o aviso de Realtime. **Não alterar `lib/game`** salvo necessidade comprovada por um teste.
- O cliente lê por route handlers em `app/api/e/[code]/...`, com TanStack Query no navegador; a invalidação vem de um canal Broadcast do Supabase (`event:{code}`), emitido pelo servidor após cada commit. Turbinadas têm polling de 3s durante janelas abertas.
- O servidor é a autoridade: finalistas e pódio são **derivados no servidor** (o `lib/game` não os escolhe), e nenhum saldo/odd é cacheado por outro caminho que não o Realtime + route handler.

**Stack:** Next 16.4 (App Router, route handlers), @supabase/ssr + @supabase/supabase-js (canal Broadcast no cliente, anon key), @tanstack/react-query (dependência NOVA, versão exata sem `^`/`~`), Drizzle/postgres.js, zod 4.6.7, `crypto.randomInt` (sementes no servidor), Vitest, CSS Modules.

**Specs:**
- Arquitetura: `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` §2 (segurança), §3 (modelo), §4 (todas as transições após `draw_closed`), §5 (tempo real), §6.1–6.5, §6.7.
- `docs/regras-de-negocio.md`: "Fluxo do evento", "Votação", "Apostas", "Economia de moedas".
- `docs/superpowers/DECISOES.md`: B2 (desempate em qualquer posição), B3 (`reveal_step` pelo celular do admin), B4 (bônus de entrada tardia), B6 (painel do dia), B7 (opções do palpite), R6 (reconfirmação de odd), R7 (polling de turbinada), R8 (sem master em fase de aposta — não entra aqui, é do Plano 7), e os "Detalhes de cálculo já fixados".

## Restrições globais

**Fluxo e código**
- Branch `dia-do-evento` a partir de `main` atualizada. Um commit por task, um PR no fim; revisão da branch inteira por um revisor novo (modelo mais capaz) antes do merge.
- `git add` com arquivos específicos. Nunca `git add .`; nunca commitar `.env.local`.
- TS strict, sem `any`. `import type` (por `verbatimModuleSyntax`), imports relativos (sem alias `@/`). Arquivos até ~200 linhas, funções até ~40. Dividir schema/ações por domínio.
- Testes em `tests/`, nomes em inglês estilo BDD (`describe` nomeia o sujeito, `it("should …")`, encadeando com `and …`). Um comportamento por teste; assert sobre comportamento real, não sobre mocks.
- Dependência nova: **só** `@tanstack/react-query`, em versão exata (fixar a versão instalada, sem `^`/`~`). Se surgir outra necessidade, parar e perguntar.
- Migrations SQL são a fonte da verdade; o schema Drizzle espelha. Toda tabela/coluna nova precisa de `enable row level security` + `force row level security` próprios (a 0004 só rodou o loop uma vez) e grants explícitos quando houver leitura pública. `pin_hash` nunca entra em grant.
- Ciclo de cada task: escrever o teste → `npx vitest run <arquivo>` (FAIL) → código mínimo → mesmo comando (PASS) → `npm run test:run && npm run lint && npm run typecheck` (PASS) → marcar as checkboxes do plano e atualizar o Histórico do ROADMAP → commit só com os arquivos da task.
- Docker precisa estar rodando pros testes de integração (`npm run db:start`/`db:reset`). Os testes truncam o banco; o `NTAU` do seed some depois do `test:run`.

**Regras de negócio (valores exatos — tudo vem de `GameConfig` em `lib/game/config.ts`)**
- Moedas: start 100, organize 50, cook 50, vote 20, ingredientHit 10, podium [500,300,150], auctionBonus 100.
- Apostas: minStake 10, maxStake 100. Odds em pontos-base inteiros via `quoteOdd`; gravar `locked_odd` com `bpToNumeric`; ler com `bpFromNumeric` (NUNCA `Number(s)*10000`). `OPTION_SEED = 10` por opção, já incluída em `staked_total`/`market_total` passados ao `quoteOdd`.
- Janelas: `windows.qualifMs` 600000, `windows.finalMs` 300000. `enabledMarkets` default = todos.
- Clamp de odd: min 1,1x, max 10x, 15x com turbinada (já no `quoteOdd`).
- Bônus de coragem: +30%/+20%/+10%/0 por minuto desde `opens_at` (já no `courageBonusPct`).
- Universo de votantes/apostadores: admin nunca vota nem aposta. `qualifVoters.expected` = participantes `role <> 'admin'`. `finalVoters.expected` = `role <> 'admin'` menos os 2 cozinheiros finalistas. "Completou o questionário" = respondeu todos os pratos menos o próprio (`isQuestionnaireComplete`). Desistente (`withdrawn`) e `guest` votam e apostam normalmente; só o prato do desistente/ausente não existe na batalha.
- Finalistas = top 2 do ranking da classificatória (`results` stage `qualif`, rank 1 e 2). Pódio = 1º/2º da **final** (vencedor/perdedor do duelo) e 3º = rank 3 do ranking da classificatória.

**Sementes (decisão 7=a)** — geradas no servidor com `crypto.randomInt(0, 2**32)` e passadas a `createRng`:
- `tasting`: uma semente gravada em `games.tasting_seed` (migration 0008); alimenta `assignTastingNumbers` e, em seguida, `guessOptions` de cada prato (ordem fixa: numeração primeiro, depois as opções em ordem de `dishId`).
- `qualif_revealed`: uma semente que alimenta `scoreQualif` depois `qualifWinners` (ordem fixa), gravada em `results.tiebreak_seed` das linhas da classificatória.
- `final_betting`/`qualif_betting`: uma semente pro `planBoosts`, gravada em `bet_windows.boost_seed` (migration 0009).
- `grand_reveal`: `resolveFinal` desempata por `qualifRank`, não usa Rng — sem semente.

**Segurança (inegociável)**
- Nenhuma policy de INSERT/UPDATE/DELETE pra `anon`/`authenticated`. Toda escrita por server action na conexão de service (`lib/server/db.ts`), toda leitura por route handler no cliente de sessão (`createSessionClient`, RLS ativa). O único canal do navegador com o Supabase é o Broadcast de avisos (`event:{code}`), que não carrega dados.
- `applyCoins` + `withIdempotency` em toda ação que mexe em moedas. As transições que creditam muita gente usam uma `idempotency_key` derivada da fase (ex.: `phase:{eventId}:{to}`), pra não creditar de novo num replay.
- `dish_secrets` já é liberado por RLS a partir de `grand_reveal`; não expor cozinheiro antes disso por nenhuma leitura.

## Review Focus

1. **Aposta com odd que caiu entre ver e confirmar (R6).** A pessoa vê 2,61x, outra aposta entra, o servidor recalcula e vê que caiu: devolve a odd nova (`needsReconfirm`) sem gravar o bilhete nem debitar. Task 7.
2. **Desistente / prato ausente.** `tasting` marca o prato `absent` e o cozinheiro `withdrawn`; ele continua votando e apostando (universo exclui só o admin), e o próprio prato some da lista do questionário. Tasks 3 e 5.
3. **Fase avança sem volta com gente faltando (R11).** `qualif_betting`/`final_betting` só pedem confirmação (warnings); `qualif_revealed`/`grand_reveal` são bloqueados até a janela fechar ou o admin "fechar agora". Tasks 3, 6 e 16.
4. **Dupla aposta / corrida de saldo.** `unique(market_id, participant_id)` + `SELECT … FOR UPDATE` no mercado e na carteira; a 2ª tentativa vira `already_bet`; 20 apostas simultâneas mantêm `staked_total` exato e nenhum saldo negativo. Task 7.
5. **Aviso de Realtime perdido não quebra nada.** Ao reconectar o socket ou a aba voltar a ficar visível, o cliente refaz as queries ativas; o aviso só adianta a recarga. A turbinada de 30s aparece com ≤3s de atraso pelo polling. Tasks 12.

---

## Tarefas

### Task 1 — Branch, plano, migration `games.tasting_seed`, TanStack Query
**Arquivos:** criar `docs/superpowers/plans/2026-10-15-dia-do-evento.md` (este plano), `supabase/migrations/0008_tasting_seed.sql` (`alter table games add column tasting_seed bigint`); modificar o schema Drizzle de `games` (espelhar `tastingSeed`), `package.json` (add `@tanstack/react-query` exato), `app/layout.tsx` (ou um `providers.tsx` client) com `QueryClientProvider`; teste RLS/mirror.
**Interfaces produzidas:** coluna `games.tasting_seed`; provider de query montado.
- [x] Teste: mirror inclui `tastingSeed`; RLS confirma a coluna. Ver falhar.
- [x] Migration + espelho Drizzle + `npm i -E @tanstack/react-query` + provider client no layout.
- [x] `db:reset` aplica; `test:run && lint && typecheck`. Commit.
**Demo:** migration aplica e as telas atuais carregam com o provider.

### Task 2 — `loadSnapshot` completo
**Arquivos:** modificar `lib/server/phase/snapshot.ts`; teste `tests/server/phase/snapshot.test.ts`.
**Interfaces consumidas:** `PhaseSnapshot` (lib/game/phases.ts). **Produzidas:** `loadSnapshot` preenchendo os campos do dia.
- [x] Testes RED: pratos confirmados/ausentes; `qualifVoters` (expected = `role<>'admin'`, completed = quem respondeu todos menos o próprio); `finalVoters` (expected exclui os 2 finalistas); `betWindowClosesAtMs` da janela da fase atual.
- [x] Implementar a query. GREEN + full. Commit.
**Demo:** `checkTransition` bloqueia/avisa com dados reais.

### Task 3 — Transições sem pote: `checkin`, `tasting`, `final_voting` + `closeWindowNow`
**Arquivos:** modificar `lib/server/phase/advance.ts` (incluir no `ALLOWED` e no `applyEffects`); criar `lib/server/phase/effects/checkin.ts`, `tasting.ts`, `final-voting.ts`, `lib/server/phase/close-window.ts`; actions e schemas; testes de integração.
**Interfaces consumidas:** `transitionCredits`, `applyCoins`, `withIdempotency`, `assignTastingNumbers`, `guessOptions`. **Produzidas:** `closeWindowNow({adminAuthUid, nowMs})`.
- [x] `checkin`: +100 todos, +50 admin, idempotente por `phase:{eventId}:checkin`.
- [x] `tasting`: pratos sem check-in → `absent` e cozinheiro → `withdrawn`; `assignTastingNumbers` (semente em `games.tasting_seed`); copia `dessert_name`; gera `dish_guess_options` via `guessOptions` (erradas entre todos os ingredientes do jogo); +50 por prato confirmado; abre o questionário.
- [x] `final_voting`: abre o voto (sem créditos).
- [x] `closeWindowNow`: grava `closes_at = now()` na `bet_windows` da fase atual.
- [x] GREEN + full. Commit.
**Demo:** do check-in à abertura do voto da final, com créditos e numeração corretos.

### Task 4 — Check-in dos pratos (ação do admin)
**Arquivos:** criar `lib/server/battle/checkin.ts` (`setCheckin`), schema, action; teste.
**Interfaces produzidas:** `setCheckin({adminAuthUid, dishId, status: "confirmed"|"absent"|"pending"})` — só na fase `checkin`.
- [x] Testes RED: confirmar/ausente/pendente; recusa não-admin; recusa fora de `checkin`.
- [x] Implementar. GREEN + full. Commit.
**Demo:** admin confirma/desconfirma pratos; o contador do snapshot reflete.

### Task 5 — Questionário: salvar nota por prato
**Arquivos:** criar `lib/server/battle/rating.ts` (`saveRating`), schema zod, action; teste.
**Interfaces consumidas:** `isQuestionnaireComplete`, `dishesToRate`, `applyCoins`, `withIdempotency`. **Produzidas:** `saveRating({authUid, dishId, tasty, looks, creative, faithful, ingredientGuess})`.
- [x] Testes RED: salvar; corrigir (upsert por `unique(voter_id,dish_id)`); +20 `vote` uma vez na conclusão (idempotente); recusa o próprio prato; recusa fora de `tasting`; valida 1–5 e guess 1–4.
- [x] Implementar. GREEN + full. Commit.
**Demo:** participante dá notas prato a prato; +20 cai ao completar.

### Task 6 — Abrir janelas: `qualif_betting` e `final_betting` (+ migration `boost_seed`)
**Arquivos:** `supabase/migrations/0009_boost_seed.sql` (`alter table bet_windows add column boost_seed bigint`); espelho Drizzle; `lib/server/phase/effects/open-window.ts`; incluir no `advancePhase`; teste.
**Interfaces consumidas:** `marketsToOpen`, `planBoosts`, `createRng`. **Produzidas:** efeito que cria janela, mercados, opções e boosts.
- [x] Testes RED: `qualif_betting` fecha o voto, cria janela (`qualifMs`), mercados ligados (controversial off <5 pratos), opções semeadas (`staked_total=10`), boosts (semente em `boost_seed`). `final_betting`: deriva os 2 finalistas de `results`, cria duel+margin e boosts (`finalMs`).
- [x] Implementar. GREEN + full. Commit.
**Demo:** abrir as duas janelas cria mercados/opções/turbinadas corretos.

### Task 7 — `placeBet` (apostar)
**Arquivos:** criar `lib/server/battle/bet.ts` (`placeBet`), schema, action; teste de integração incl. concorrência.
**Interfaces consumidas:** `validateBet`, `quoteOdd`, `activeBoostOn`, `needsReconfirm`, `bpToNumeric`, `applyCoins`, `withIdempotency`. **Produzidas:** `placeBet({authUid, optionId, stake, expectedOddBp, idempotencyKey})`.
- [x] Testes RED: travar bilhete (debita `bet_stake`, atualiza totais); reconfirmação quando a odd caiu (nada gravado); `already_bet`; saldo insuficiente; finalista barrado na final; 20 apostas simultâneas → `staked_total` exato e saldo nunca negativo; replay da mesma `idempotency_key` → um efeito só.
- [x] Implementar com `FOR UPDATE` no mercado e na carteira. GREEN + full. Commit.
**Demo:** duas abas apostando movem a odd; bilhete trava; reconfirmação funciona.

### Task 8 — `qualif_revealed` (liquidação da classificatória)
**Arquivos:** `lib/server/phase/effects/qualif-reveal.ts`; incluir no `advancePhase`; teste.
**Interfaces consumidas:** `scoreQualif`, `qualifWinners`, `settleBets`, `ingredientHitCredits`, `bpFromNumeric`, `payout`, `applyCoins`.
- [x] Testes RED: semente gravada em `results.tiebreak_seed` reproduz o ranking; grava `results` (score, rank, tasty_avg); mapeia vencedor→`option_id` e `settleBets` por mercado (bet_win, payout, `settled_at`); `ingredientHitCredits` numa linha só por votante; filtra ratings só dos pratos confirmados antes de pontuar.
- [x] Implementar (ordem fixa `scoreQualif`→`qualifWinners`). GREEN + full. Commit.
**Demo:** revelar paga as apostas e credita os acertos do ingrediente.

### Task 9 — `grand_reveal` (final, pódio, pote, autores)
**Arquivos:** `lib/server/phase/effects/grand-reveal.ts`; incluir no `advancePhase`; teste.
**Interfaces consumidas:** `resolveFinal`, `settleBets`, `duelCommissions`, `podiumCredits`, `splitPot`, `applyCoins`, `bpFromNumeric`.
- [x] Testes RED: `resolveFinal` resolve o duelo; `settleBets` de duel e margin; `duelCommissions` (10% do `real_staked`); pódio derivado (1º/2º da final, 3º do rank 3 da classificatória) com `podiumCredits`; grava `results` da final; `splitPot` exibido; `dish_secrets` fica legível (RLS).
- [x] Implementar. GREEN + full. Commit.
**Demo:** revelar paga a final, dá o pódio e libera os autores.

### Task 10 — `reveal_step` (sub-passos de suspense)
**Arquivos:** criar `lib/server/phase/reveal.ts` (`advanceReveal`), action, schema; `lib/ui/reveal-view.ts` (`revealView`); testes do view (puro) e da ação.
**Interfaces produzidas:** `advanceReveal({adminAuthUid})` incrementa `events.reveal_step` com teto por fase; `revealView(phase, step)` → sub-passos do canvas.
- [x] Testes RED: incrementa dentro de `qualif_revealed` (Suspense→Finalistas→Apostas pagas) e `grand_reveal` (Suspense→Campeão→Quem fez); teto; recusa fora dessas fases/não-admin; `revealView` mapeia certo.
- [x] Implementar. GREEN + full. Commit.
**Demo:** admin avança o suspense; o estado reflete no view.

### Task 11 — Route handlers de leitura (`app/api/e/[code]/...`)
**Arquivos:** criar `app/api/e/[code]/odds/route.ts`, `wallet/route.ts`, `votes/route.ts`, `me/route.ts`, `reveal/route.ts`; helper de resolução de participante por cookie; testes de integração por handler.
- [x] Testes RED por handler: `odds` (mercados/opções/janela/boosts ativos + `server_now`), `wallet` (saldo+extrato do dono), `votes` (`vote_progress`), `me` (meu bilhete/voto), `reveal` (fase, reveal_step, resultados liberados). Cada um lê com o cliente de sessão (RLS).
- [x] Implementar. GREEN + full. Commit.
**Demo:** `GET` devolve os dados certos por papel/fase; nada vaza antes da hora.

### Task 12 — Infra de Realtime: emissão + assinatura + hooks de query
**Arquivos:** criar `lib/realtime/emit.ts` (emissão pós-commit via API HTTP de Broadcast, tópicos `phase|bets|wallet|votes|people|auction|sponsors`), `lib/realtime/channel.ts` (assina `event:{code}` no cliente, anon key), `lib/realtime/topics.ts` (mapa tópico→queries, puro), hooks de query (`useOdds`, `useWallet`, etc.) com polling de 3s das turbinadas enquanto a janela está aberta; chamar `emit` ao fim de cada ação do dia; teste do mapa (puro).
- [x] Teste RED do mapa tópico→queries invalidadas; refetch em reconnect e `visibilitychange`.
- [x] Implementar emissão + assinatura + hooks. GREEN + full. Commit.
**Demo:** uma aposta numa aba atualiza a odd na outra sem recarregar; turbinada aparece em ≤3s.

### Task 13 — Tela: Degustação e notas (`/e/[code]/degustacao`)
**Arquivos:** criar a rota + CSS Module; componentes client; reusar tokens do canvas.
- [x] Navegador de pratos (exclui o próprio), 4 perguntas com pesos (40/15/15/20), palpite do ingrediente (peso 10%), nota ao vivo (`Σ(v·w)/0.9`), "Próximo prato"/"Enviar notas · +20 moedas"/"Faltam pratos sem nota", tela "Notas enviadas". Usa `saveRating` e `useVotes`/`useMe`. Textos verbatim do canvas.
- [x] full. Commit.
**Demo:** participante responde o questionário inteiro.

### Task 14 — Tela: Apostas (`/e/[code]/apostas`), classificatória e final
**Arquivos:** criar a rota + CSS Module; componentes client (abas de mercado, grade de odds, banners, slip, bilhete travado).
- [x] Classificatória: abas Líder/Vice/Lanterna/Mais polêmico, grade de odds (`#n`, "2,61x", TURBO), banner de bônus de coragem e de turbinada, slip com stepper (10–100), bilhete travado, reconfirmação (R6). Final: duelo + lavada/apertada. Usa `placeBet` e `useOdds` com polling.
- [x] full. Commit.
**Demo:** apostar nas duas fases com odds ao vivo e reconfirmação.

### Task 15 — Tela: voto da final + Carteira (`/e/[code]/final`, `/e/[code]/carteira`)
**Arquivos:** criar `lib/server/battle/final-vote.ts` (`saveFinalVote`), schema, action; as duas rotas + CSS Modules.
**Interfaces produzidas:** `saveFinalVote({authUid, dishId})` — fase `final_voting`, voter não-finalista, upsert por `unique(game_id, voter_id)`.
- [x] Testes RED do `saveFinalVote`; telas: voto direto entre os 2 finalistas (estados voto/apostas/fim); carteira com saldo, bilhete aberto, filtros (Tudo/Ganhos/Gastos) e extrato (reason→rótulo), textos do canvas.
- [x] full. Commit.
**Demo:** votar na final e ver o extrato atualizar.

### Task 16 — Painel do dia do admin (`/e/[code]/admin` estendido)
**Arquivos:** estender `lib/ui/panel-view.ts` (ou criar `day-step.ts`) pra cobrir todas as fases; estender `app/e/[code]/admin/page.tsx` e componentes client; check-in e numeração como passo.
- [x] Card "AGORA" com status/métrica/pendências; sub-passos de revelação (chips); botão "fechar agora" nas fases de aposta; painel de confirmação de avanço (R11). Reusa `advancePhaseAction`, `closeWindowNow`, `advanceReveal`, `setCheckin`. Views puros testados.
- [x] full. Commit.
**Demo:** conduzir o dia inteiro do check-in à grande revelação por uma aba admin.

### Task 17 — Home do dia + fecho
**Arquivos:** estender `lib/ui/home-view.ts` (`nowCard`/`timelineIndex` com os textos do canvas pras fases do dia); ligar a home às telas certas por fase; atualizar `docs/superpowers/ROADMAP.md` (Plano 5 feito, notas pro Plano 6).
- [x] Views puros testados; home liga pra degustação/apostas/final/carteira por fase. Verificação ao vivo: `db:reset`, `event:create` (NTAU criado + PIN do admin). O passo manual de abrir 3+ abas fica pro usuário; o servidor é coberto pela suíte de integração.
- [x] full. Commit. Atualiza ROADMAP e Histórico.
**Demo:** fluxo completo do participante, da chegada à grande revelação, com odds ao vivo e revelações.

---

**Notas de execução:**
- Duas migrations novas: `0008_tasting_seed.sql` (Task 1) e `0009_boost_seed.sql` (Task 6). Cada coluna nova precisa estar coberta por grant/RLS consistente com a 0004/0005.
- `@tanstack/react-query` é a única dependência nova, em versão exata.
- Não cachear saldo/odds por nenhum caminho que não seja route handler + Realtime (proibição herdada dos planos anteriores).
- Ao terminar, abrir PR da branch `dia-do-evento` e pedir revisão da branch inteira por um revisor novo antes do merge.

---

## Correções pós-revisão (NEEDS_CHANGES → fix pass)

A revisão multi-modelo apontou que algumas checkboxes acima foram marcadas cedo demais. Correção honesta do estado real:

**Corrigido no fix pass (com teste RED→GREEN):**
- Check-in agora tem UI no painel do dia (`DayPanel` → `CheckinList`, lê por `readCheckinDishes` via service, grava por `setCheckinAction`). Antes o dia travava em `checkin`.
- `games.tasting_seed` e `bet_windows.boost_seed` saíram do grant público (migration `0010_hide_seeds.sql`): `anon`/`authenticated` não leem mais as sementes (teste `tests/rls/seeds-hidden.test.ts`).
- `saveRating` e `saveFinalVote` recusam `admin` (`admin_cannot_rate`/`admin_cannot_vote`).
- `placeBet` trava a linha do **mercado** (`for update of m`), não só a opção; regressão com apostas concorrentes em opções diferentes.
- `readReveal` filtra o payload por `reveal_step` (ranking/autores não vazam no instante da virada de fase).
- `readOdds` filtra mercados pelo stage da fase (classificatória some na tela da final).
- `readVotes` é fase-aware (deriva de `loadSnapshot`: "completou" na degustação; finalistas fora na final).
- `applyQualifReveal`/`applyGrandReveal` são idempotentes por fase (duplo-toque não re-credita).
- Pódio credita 1º/2º sempre, 3º só quando existe.
- Query `tasting` e `checkin` entraram no mapa de tópicos do Realtime; `phase` dispara `router.refresh()`.
- Tela "Notas enviadas" (done-state) na degustação; card de `checkin` na home; campeão aparece na tela da final em `grand_reveal`.
- `resetDb` dos testes ficou determinístico (lock_timeout + retry): suíte roda 3× seguidas sem deadlock.

**Adiado como Minor (precisa do teu aval):**
- `splitPot` (divisão do pote em dinheiro) ainda não é exibido em nenhuma tela — é só exibição, derivável de `paidCooks` na hora. Entra numa tela de encerramento (Plano 7, com a TV) ou num cartão do painel.
- Reatividade fina: estados "encerrado" no slip de aposta e no questionário quando a janela/fecha a fase (hoje o servidor recusa e o cliente mostra erro genérico); elegibilidade de finalista exibida antes do submit; home assinar o canal pra `router.refresh()` próprio.
- `lib/server/read/*` descarta `error` do Supabase (vazio vs falha de infra).
- Canal Broadcast público e gravável (amplificação, sem vazamento) — decisão de MVP a registrar.
- `emitTopic` sem timeout; `withIdempotency` do `placeBet` guarda também as falhas.
